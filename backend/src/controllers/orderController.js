import { db } from "../config/db.js";
import { buildEsewaForm, createEsewaTransactionUuid, getBackendBaseUrl } from "../utils/esewa.js";

const parseIntSafe = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) ? n : null;
};

const normalizeStatus = (status) => {
  if (status == null) return null;
  const v = String(status).trim().toLowerCase();
  const allowed = [
    "payment_pending",
    "placed",
    "paid",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ];
  return allowed.includes(v) ? v : null;
};

const canCancelStatus = (status) => {
  const v = String(status || "").toLowerCase();
  return ["payment_pending", "placed", "processing"].includes(v);
};

const normalizePaymentMethod = (method) => {
  if (method == null) return null;
  const v = String(method).trim().toLowerCase();
  const allowed = ["cod", "qr", "esewa"];
  return allowed.includes(v) ? v : null;
};

const parseMoney = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const getActiveDeliveryZoneByCity = async (conn, city) => {
  const [rows] = await conn.query(
    `SELECT id, city, delivery_fee, cod_available, eta_days_min, eta_days_max
     FROM delivery_zones
     WHERE is_active=1 AND LOWER(city)=LOWER(?)
     LIMIT 1`,
    [String(city || "").trim()]
  );
  return rows[0] || null;
};

const insertOrderEvent = async (conn, { orderId, eventType, message = null, actorUserId = null }) => {
  try {
    await conn.query(
      "INSERT INTO order_events (order_id, event_type, message, actor_user_id) VALUES (?, ?, ?, ?)",
      [orderId, String(eventType || "").slice(0, 64), message ? String(message).slice(0, 255) : null, actorUserId]
    );
  } catch (e) {
    if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
  }
};

const upsertOrderFulfillment = async (
  conn,
  { orderId, courierName = null, trackingNumber = null, trackingUrl = null, notes = null, shippedAt = null, deliveredAt = null }
) => {
  try {
    await conn.query(
      `INSERT INTO order_fulfillment (order_id, courier_name, tracking_number, tracking_url, notes, shipped_at, delivered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         courier_name=VALUES(courier_name),
         tracking_number=VALUES(tracking_number),
         tracking_url=VALUES(tracking_url),
         notes=VALUES(notes),
         shipped_at=COALESCE(order_fulfillment.shipped_at, VALUES(shipped_at)),
         delivered_at=COALESCE(order_fulfillment.delivered_at, VALUES(delivered_at))`,
      [
        orderId,
        courierName,
        trackingNumber,
        trackingUrl,
        notes,
        shippedAt,
        deliveredAt,
      ]
    );
  } catch (e) {
    if (e?.code === "ER_NO_SUCH_TABLE") {
      const err = new Error(
        "Server DB table missing: order_fulfillment. Run backend/sql/order_fulfillment_schema.sql and try again."
      );
      err.status = 500;
      throw err;
    }
    throw e;
  }
};

const cancelOrderAndRestock = async ({ conn, orderId, actorUserId, isAdmin }) => {
  const [orderRows] = await conn.query(
    `SELECT id, user_id, status
     FROM orders
     WHERE id=?
     FOR UPDATE`,
    [orderId]
  );

  if (!orderRows.length) {
    const err = new Error("Order not found");
    err.status = 404;
    throw err;
  }

  const order = orderRows[0];
  if (!isAdmin && order.user_id !== actorUserId) {
    const err = new Error("Not authorized");
    err.status = 403;
    throw err;
  }

  if (String(order.status).toLowerCase() === "cancelled") {
    return { order, alreadyCancelled: true };
  }

  if (!canCancelStatus(order.status)) {
    const err = new Error("Order can no longer be cancelled");
    err.status = 400;
    throw err;
  }

  const [items] = await conn.query(
    `SELECT product_id, quantity
     FROM order_items
     WHERE order_id=?`,
    [orderId]
  );

  if (items.length) {
    const productIds = [...new Set(items.map((i) => i.product_id))];
    await conn.query(
      `SELECT id
       FROM products
       WHERE id IN (?)
       FOR UPDATE`,
      [productIds]
    );

    for (const it of items) {
      const qty = Number(it.quantity);
      if (Number.isFinite(qty) && qty > 0) {
        await conn.query("UPDATE products SET stock = stock + ? WHERE id=?", [qty, it.product_id]);
      }
    }
  }

  await conn.query("UPDATE orders SET status=? WHERE id=?", ["cancelled", orderId]);

  try {
    await conn.query(
      `UPDATE order_payments
       SET status='cancelled'
       WHERE order_id=? AND status IN ('pending','initiated')`,
      [orderId]
    );
  } catch (e) {
    if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
  }

  await insertOrderEvent(conn, {
    orderId,
    eventType: "cancelled",
    message: "Order cancelled",
    actorUserId,
  });

  return { order: { ...order, status: "cancelled" }, alreadyCancelled: false };
};

const normalizeShipping = (raw) => {
  const allowedCities = new Map([
    ["kathmandu", "Kathmandu"],
    ["lalitpur", "Lalitpur"],
    ["bhaktapur", "Bhaktapur"],
  ]);

  const input = raw && typeof raw === "object" ? raw : {};
  const cityRaw = String(input.city || "").trim();
  const cityKey = cityRaw.toLowerCase();
  const cityCanonical = allowedCities.get(cityKey) || cityRaw;

  const shipping = {
    fullName: String(input.fullName || "").trim(),
    phone: String(input.phone || "").trim(),
    addressLine1: String(input.addressLine1 || "").trim(),
    addressLine2: String(input.addressLine2 || "").trim(),
    city: cityCanonical,
    state: String(input.state || "").trim(),
    postalCode: String(input.postalCode || "").trim(),
    landmark: String(input.landmark || "").trim(),
    notes: String(input.notes || "").trim(),
  };

  const errors = [];
  if (!shipping.fullName) errors.push("Full name is required");
  if (!shipping.phone) errors.push("Phone is required");
  if (!shipping.addressLine1) errors.push("Address is required");
  if (!shipping.city) errors.push("City is required");
  if (shipping.city && !allowedCities.has(shipping.city.toLowerCase())) {
    errors.push("Delivery is available only in Kathmandu, Lalitpur, and Bhaktapur");
  }

  if (shipping.phone && shipping.phone.length < 7) errors.push("Phone looks too short");
  if (shipping.fullName.length > 255) errors.push("Full name is too long");
  if (shipping.phone.length > 32) errors.push("Phone is too long");
  if (shipping.addressLine1.length > 255) errors.push("Address is too long");
  if (shipping.addressLine2.length > 255) errors.push("Address line 2 is too long");
  if (shipping.city.length > 128) errors.push("City is too long");
  if (shipping.state.length > 128) errors.push("State is too long");
  if (shipping.postalCode.length > 32) errors.push("Postal code is too long");
  if (shipping.landmark.length > 255) errors.push("Landmark is too long");
  if (shipping.notes.length > 500) errors.push("Notes is too long");

  return { shipping, errors };
};

// -----------------------------
// POST /api/orders/checkout
// Real-world safe checkout baseline:
// - Transaction
// - Locks cart items and product rows
// - Validates availability + stock
// - Snapshots item price/name into order_items
// - Decrements stock
// - Clears cart items
// - Optional idempotency via Idempotency-Key header
// -----------------------------
export const placeOrder = async (req, res) => {
  const userId = req.user.id;
  const idempotencyKey = req.get("Idempotency-Key")?.trim() || null;
  const paymentMethod = normalizePaymentMethod(req.body?.paymentMethod);
  const { shipping, errors: shippingErrors } = normalizeShipping(req.body?.shipping);

  if (!paymentMethod) {
    return res.status(400).json({ message: "Select a payment method (cod, qr, or esewa)" });
  }

  if (shippingErrors.length) {
    return res.status(400).json({ message: shippingErrors[0] });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // Serialize per-user checkout
    await conn.query("SELECT id FROM users WHERE id=? FOR UPDATE", [userId]);

    if (idempotencyKey) {
      const [existingOrders] = await conn.query(
        "SELECT id, status, total_amount, created_at FROM orders WHERE user_id=? AND idempotency_key=? LIMIT 1",
        [userId, idempotencyKey]
      );
      if (existingOrders.length) {
        await conn.commit();
        return res.json({ order: existingOrders[0], reused: true });
      }
    }

    // Lock cart items for this user
    const [cartItems] = await conn.query(
      `SELECT ci.product_id, ci.quantity
       FROM carts c
       JOIN cart_items ci ON ci.cart_id=c.id
       WHERE c.user_id=?
       FOR UPDATE`,
      [userId]
    );

    if (!cartItems.length) {
      await conn.rollback();
      return res.status(400).json({ message: "Your cart is empty" });
    }

    // Validate qtys early
    for (const item of cartItems) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Invalid cart item quantity" });
      }
    }

    const productIds = [...new Set(cartItems.map((i) => i.product_id))];

    // Lock products
    const [productRows] = await conn.query(
      `SELECT id, name, price, stock, is_active
       FROM products
       WHERE id IN (?)
       FOR UPDATE`,
      [productIds]
    );

    const productById = new Map(productRows.map((p) => [p.id, p]));

    // Validate availability + stock
    const orderLines = [];
    let itemsTotal = 0;

    for (const item of cartItems) {
      const product = productById.get(item.product_id);
      if (!product) {
        await conn.rollback();
        return res.status(400).json({ message: "A product in your cart no longer exists" });
      }

      if (!product.is_active) {
        await conn.rollback();
        return res.status(400).json({ message: `"${product.name}" is not available` });
      }

      if (item.quantity > product.stock) {
        await conn.rollback();
        return res.status(400).json({
          message: `Only ${product.stock} left in stock for "${product.name}"`,
        });
      }

      const unitPrice = Number(product.price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Invalid product price" });
      }

      const lineTotal = unitPrice * item.quantity;
      itemsTotal += lineTotal;
      orderLines.push({
        productId: product.id,
        productName: product.name,
        unitPrice,
        quantity: item.quantity,
        lineTotal,
      });
    }

    // Delivery fee based on configured zones
    let deliveryZone = null;
    try {
      deliveryZone = await getActiveDeliveryZoneByCity(conn, shipping.city);
    } catch (e) {
      if (e?.code === "ER_NO_SUCH_TABLE") {
        await conn.rollback();
        return res.status(500).json({
          message:
            "Server DB table missing: delivery_zones. Run backend/sql/delivery_zones_schema.sql and try again.",
        });
      }
      throw e;
    }

    if (!deliveryZone) {
      await conn.rollback();
      return res.status(400).json({
        message: "Delivery is not available for this city right now.",
      });
    }

    if (paymentMethod === "cod" && !deliveryZone.cod_available) {
      await conn.rollback();
      return res.status(400).json({ message: "Cash on delivery is not available for this city." });
    }

    const deliveryFee = parseMoney(deliveryZone.delivery_fee) ?? 0;
    const totalAmount = itemsTotal + deliveryFee;

    // Create order (header)
    const orderStatus = paymentMethod === "cod" ? "placed" : "payment_pending";
    let orderResult;
    try {
      [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, status, items_total, delivery_fee, total_amount, currency, idempotency_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, orderStatus, itemsTotal, deliveryFee, totalAmount, "NPR", idempotencyKey]
      );
    } catch (e) {
      if (e?.code === "ER_BAD_FIELD_ERROR") {
        await conn.rollback();
        return res.status(500).json({
          message:
            "Orders table is missing delivery columns. Update your DB schema (backend/sql/orders_schema.sql) and try again.",
        });
      }
      throw e;
    }

    const orderId = orderResult.insertId;

    // Shipping details (required for real-world delivery)
    try {
      await conn.query(
        `INSERT INTO order_shipping
          (order_id, full_name, phone, address_line1, address_line2, city, state, postal_code, landmark, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          shipping.fullName,
          shipping.phone,
          shipping.addressLine1,
          shipping.addressLine2 || null,
          shipping.city,
          shipping.state || null,
          shipping.postalCode || null,
          shipping.landmark || null,
          shipping.notes || null,
        ]
      );
    } catch (e) {
      if (e?.code === "ER_NO_SUCH_TABLE") {
        await conn.rollback();
        return res.status(500).json({
          message:
            "Server DB table missing: order_shipping. Run backend/sql/order_shipping_schema.sql and try again.",
        });
      }
      throw e;
    }

    // Insert order items (snapshot)
    const values = orderLines.map((l) => [
      orderId,
      l.productId,
      l.productName,
      l.unitPrice,
      l.quantity,
      l.lineTotal,
    ]);

    await conn.query(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
       VALUES ?`,
      [values]
    );

    // Decrement stock (defensive conditional update even though rows are locked)
    for (const l of orderLines) {
      const [result] = await conn.query(
        "UPDATE products SET stock = stock - ? WHERE id = ? AND is_active=1 AND stock >= ?",
        [l.quantity, l.productId, l.quantity]
      );

      if (!result.affectedRows) {
        await conn.rollback();
        return res.status(409).json({ message: "Stock changed. Please try again." });
      }
    }

    // Clear cart items (keep cart header row)
    await conn.query(
      `DELETE ci
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE c.user_id=?`,
      [userId]
    );

    // Optional: record payment intent (requires payments_schema.sql)
    let paymentDetails = { method: paymentMethod, status: "pending" };
    if (paymentMethod) {
      const paymentPid =
        paymentMethod === "esewa" ? createEsewaTransactionUuid(orderId) : `${paymentMethod}-${orderId}`;
      const paymentStatus = paymentMethod === "esewa" ? "initiated" : "pending";

      try {
        await conn.query(
          `INSERT INTO order_payments (order_id, provider, pid, amount, currency, status)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [orderId, paymentMethod, paymentPid, totalAmount, "NPR", paymentStatus]
        );
      } catch (e) {
        // Keep checkout working even if payments table isn't installed yet.
        if (e?.code === "ER_NO_SUCH_TABLE") {
          await conn.rollback();
          return res.status(500).json({
            message:
              "Server DB table missing: order_payments. Run backend/sql/payments_schema.sql and try again.",
          });
        }
        throw e;
      }

      paymentDetails = { method: paymentMethod, status: paymentStatus };
      if (paymentMethod === "esewa") {
        const backendBaseUrl = getBackendBaseUrl();

        paymentDetails.esewa = buildEsewaForm({
          totalAmount,
          transactionUuid: paymentPid,
          successUrl: `${backendBaseUrl}/api/payments/esewa/success/${orderId}/${encodeURIComponent(paymentPid)}`,
          failureUrl: `${backendBaseUrl}/api/payments/esewa/failure/${orderId}/${encodeURIComponent(paymentPid)}`,
        });
      }
    }

    await insertOrderEvent(conn, {
      orderId,
      eventType: orderStatus,
      message: orderStatus === "payment_pending" ? "Order placed (awaiting payment)" : "Order placed",
      actorUserId: userId,
    });

    await conn.commit();

    return res.status(201).json({
      order: {
        id: orderId,
        status: orderStatus,
        items_total: itemsTotal,
        delivery_fee: deliveryFee,
        total_amount: totalAmount,
        currency: "NPR",
        items: orderLines,
        payment: paymentDetails,
        shipping,
        delivery: {
          city: deliveryZone.city,
          eta_days_min: deliveryZone.eta_days_min,
          eta_days_max: deliveryZone.eta_days_max,
        },
      },
    });
  } catch (error) {
    await conn.rollback();
    console.error("PLACE ORDER ERROR:", error);

    // If idempotency key is reused concurrently, unique constraint can throw
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Duplicate order request" });
    }

    return res.status(500).json({ message: "Server error" });
  } finally {
    conn.release();
  }
};



// -----------------------------
// PUT /api/orders/:id/cancel
// Customer can cancel own order (before shipped/delivered/paid).
// Admin can cancel any order via admin endpoint.
// Restocks product quantities on cancel.
// -----------------------------
export const cancelMyOrder = async (req, res) => {
  const orderId = parseIntSafe(req.params.id);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const userId = req.user.id;
  const isAdmin = ["admin", "super_admin"].includes(req.user.role);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await cancelOrderAndRestock({
      conn,
      orderId,
      actorUserId: userId,
      isAdmin,
    });
    await conn.commit();
    return res.json({ message: "Order cancelled", ...result });
  } catch (error) {
    await conn.rollback();
    console.error("CANCEL ORDER ERROR:", error);
    return res.status(error?.status || 500).json({ message: error?.message || "Server error" });
  } finally {
    conn.release();
  }
};

// -----------------------------
// GET /api/orders/my
// -----------------------------
export const getMyOrders = async (req, res) => {
  const userId = req.user.id;
  try {
    let orders = [];
    try {
      const [rows] = await db.query(
        `SELECT o.id, o.status, o.items_total, o.delivery_fee, o.total_amount, o.currency, o.created_at, o.updated_at,
                os.full_name, os.phone, os.city,
                op.provider AS payment_method, op.status AS payment_status
         FROM orders o
         LEFT JOIN order_shipping os ON os.order_id=o.id
         LEFT JOIN (
           SELECT op1.*
           FROM order_payments op1
           JOIN (
             SELECT order_id, MAX(id) AS id
             FROM order_payments
             GROUP BY order_id
           ) latest ON latest.id=op1.id
         ) op ON op.order_id=o.id
         WHERE o.user_id=?
         ORDER BY o.created_at DESC`,
        [userId]
      );
      orders = rows;
    } catch (e) {
      if (!["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"].includes(e?.code)) throw e;
      const [rows] = await db.query(
        `SELECT id, status, total_amount, currency, created_at, updated_at
         FROM orders
         WHERE user_id=?
         ORDER BY created_at DESC`,
        [userId]
      );
      orders = rows;
    }

    res.json({ orders });
  } catch (error) {
    console.error("GET MY ORDERS ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -----------------------------
// GET /api/orders/:id
// Owner or admin can view details
// -----------------------------
export const getOrderById = async (req, res) => {
  const orderId = parseIntSafe(req.params.id);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const userId = req.user.id;
  const isAdmin = ["admin", "super_admin"].includes(req.user.role);

  try {
    const [orderRows] = await db.query(
      `SELECT id, user_id, status, items_total, delivery_fee, total_amount, currency, created_at, updated_at
       FROM orders
       WHERE id=?`,
      [orderId]
    );

    if (!orderRows.length) return res.status(404).json({ message: "Order not found" });

    const order = orderRows[0];
    if (!isAdmin && order.user_id !== userId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const [items] = await db.query(
      `SELECT id, product_id, product_name, unit_price, quantity, line_total
       FROM order_items
       WHERE order_id=?
       ORDER BY id ASC`,
      [orderId]
    );

    let shipping = null;
    let payment = null;
    let fulfillment = null;

    try {
      const [shipRows] = await db.query(
        `SELECT full_name, phone, address_line1, address_line2, city, state, postal_code, landmark, notes
         FROM order_shipping
         WHERE order_id=?
         LIMIT 1`,
        [orderId]
      );
      if (shipRows.length) shipping = shipRows[0];
    } catch (e) {
      if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    try {
      const [payRows] = await db.query(
        `SELECT provider, status, amount, currency, created_at, updated_at
         FROM order_payments
         WHERE order_id=?
         ORDER BY id DESC
         LIMIT 1`,
        [orderId]
      );
      if (payRows.length) payment = payRows[0];
    } catch (e) {
      if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    try {
      const [fulRows] = await db.query(
        `SELECT courier_name, tracking_number, tracking_url, shipped_at, delivered_at, notes
         FROM order_fulfillment
         WHERE order_id=?
         LIMIT 1`,
        [orderId]
      );
      if (fulRows.length) fulfillment = fulRows[0];
    } catch (e) {
      if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    res.json({ order: { ...order, items, shipping, payment, fulfillment } });
  } catch (error) {
    console.error("GET ORDER ERROR:", error);
    if (error?.code === "ER_BAD_FIELD_ERROR") {
      return res.status(500).json({
        message:
          "Orders table is missing delivery columns. Update your DB schema (orders_schema.sql) and try again.",
      });
    }
    res.status(500).json({ message: "Server error" });
  }
};

// -----------------------------
// GET /api/orders/admin/all
// -----------------------------
export const getAllOrdersAdmin = async (req, res) => {
  try {
    let orders = [];
    try {
      const [rows] = await db.query(
        `SELECT o.id, o.user_id, u.email, u.name, o.status, o.items_total, o.delivery_fee, o.total_amount, o.currency, o.created_at, o.updated_at,
                os.full_name AS ship_name, os.phone AS ship_phone, os.city AS ship_city,
                op.provider AS payment_method, op.status AS payment_status
         FROM orders o
         JOIN users u ON u.id=o.user_id
         LEFT JOIN order_shipping os ON os.order_id=o.id
         LEFT JOIN (
           SELECT op1.*
           FROM order_payments op1
           JOIN (
             SELECT order_id, MAX(id) AS id
             FROM order_payments
             GROUP BY order_id
           ) latest ON latest.id=op1.id
         ) op ON op.order_id=o.id
         ORDER BY o.created_at DESC`
      );
      orders = rows;
    } catch (e) {
      if (!["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"].includes(e?.code)) throw e;
      const [rows] = await db.query(
        `SELECT o.id, o.user_id, u.email, u.name, o.status, o.total_amount, o.currency, o.created_at, o.updated_at
         FROM orders o
         JOIN users u ON u.id=o.user_id
         ORDER BY o.created_at DESC`
      );
      orders = rows;
    }

    res.json({ orders });
  } catch (error) {
    console.error("GET ALL ORDERS ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -----------------------------
// PUT /api/orders/admin/:id/status
// -----------------------------
export const updateOrderStatus = async (req, res) => {
  const orderId = parseIntSafe(req.params.id);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const status = normalizeStatus(req.body?.status);
  if (!status) return res.status(400).json({ message: "Invalid status" });

  try {
    // Track shipped/delivered timestamps in fulfillment table (if installed)
    if (status === "shipped" || status === "delivered") {
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        await upsertOrderFulfillment(conn, {
          orderId,
          shippedAt: status === "shipped" ? new Date() : null,
          deliveredAt: status === "delivered" ? new Date() : null,
        });
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        if (e?.status) return res.status(e.status).json({ message: e.message });
        throw e;
      } finally {
        conn.release();
      }
    }

    if (status === "cancelled") {
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        await cancelOrderAndRestock({
          conn,
          orderId,
          actorUserId: req.user.id,
          isAdmin: true,
        });
        await conn.commit();
      } catch (error) {
        await conn.rollback();
        console.error("ADMIN CANCEL ORDER ERROR:", error);
        return res.status(error?.status || 500).json({ message: error?.message || "Server error" });
      } finally {
        conn.release();
      }

      return res.json({ message: "Order cancelled", status });
    }

    const [result] = await db.query("UPDATE orders SET status=? WHERE id=?", [status, orderId]);
    if (!result.affectedRows) return res.status(404).json({ message: "Order not found" });

    const conn2 = await db.getConnection();
    try {
      await insertOrderEvent(conn2, {
        orderId,
        eventType: status,
        message: `Status updated to ${status}`,
        actorUserId: req.user.id,
      });
    } finally {
      conn2.release();
    }

    try {
      if (status === "paid") {
        await db.query(
          `UPDATE order_payments
           SET status = CASE provider WHEN 'cod' THEN 'collected' ELSE 'verified' END
           WHERE order_id=? AND status IN ('pending','initiated')`,
          [orderId]
        );
      } else if (status === "cancelled") {
        await db.query(
          `UPDATE order_payments
           SET status='cancelled'
           WHERE order_id=? AND status IN ('pending','initiated')`,
          [orderId]
        );
      }
    } catch (e) {
      if (e?.code !== "ER_NO_SUCH_TABLE") throw e;
    }

    res.json({ message: "Order status updated", status });
  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -----------------------------
// GET /api/orders/:id/events
// Owner or admin can view timeline events
// -----------------------------
export const getOrderEvents = async (req, res) => {
  const orderId = parseIntSafe(req.params.id);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const userId = req.user.id;
  const isAdmin = ["admin", "super_admin"].includes(req.user.role);

  try {
    const [orderRows] = await db.query("SELECT id, user_id FROM orders WHERE id=? LIMIT 1", [orderId]);
    if (!orderRows.length) return res.status(404).json({ message: "Order not found" });
    const order = orderRows[0];
    if (!isAdmin && order.user_id !== userId) return res.status(403).json({ message: "Not authorized" });

    const [events] = await db.query(
      `SELECT id, event_type, message, actor_user_id, created_at
       FROM order_events
       WHERE order_id=?
       ORDER BY created_at ASC, id ASC
       LIMIT 200`,
      [orderId]
    );

    return res.json({ events });
  } catch (error) {
    console.error("GET ORDER EVENTS ERROR:", error);
    if (error?.code === "ER_NO_SUCH_TABLE") {
      return res.json({ events: [] });
    }
    return res.status(500).json({ message: "Server error" });
  }
};

// -----------------------------
// PUT /api/orders/admin/:id/fulfillment
// Admin: set courier/tracking for an order
// -----------------------------
export const updateOrderFulfillment = async (req, res) => {
  const orderId = parseIntSafe(req.params.id);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const courierName = req.body?.courierName ? String(req.body.courierName).trim().slice(0, 128) : null;
  const trackingNumber = req.body?.trackingNumber ? String(req.body.trackingNumber).trim().slice(0, 128) : null;
  const trackingUrl = req.body?.trackingUrl ? String(req.body.trackingUrl).trim().slice(0, 500) : null;
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 500) : null;

  if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
    return res.status(400).json({ message: "Tracking URL must start with http:// or https://" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [orderRows] = await conn.query("SELECT id FROM orders WHERE id=? FOR UPDATE", [orderId]);
    if (!orderRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Order not found" });
    }

    await upsertOrderFulfillment(conn, {
      orderId,
      courierName,
      trackingNumber,
      trackingUrl,
      notes,
    });

    await insertOrderEvent(conn, {
      orderId,
      eventType: "tracking_updated",
      message: "Tracking information updated",
      actorUserId: req.user.id,
    });

    await conn.commit();
    return res.json({ message: "Fulfillment updated" });
  } catch (error) {
    await conn.rollback();
    console.error("UPDATE FULFILLMENT ERROR:", error);
    return res.status(error?.status || 500).json({ message: error?.message || "Server error" });
  } finally {
    conn.release();
  }
};

// -----------------------------
// GET /api/orders/delivery/zones
// Public: used to show delivery fee/ETA before checkout
// -----------------------------
export const getDeliveryZones = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT city, delivery_fee, cod_available, eta_days_min, eta_days_max
       FROM delivery_zones
       WHERE is_active=1
       ORDER BY city ASC`
    );
    return res.json({ zones: rows });
  } catch (error) {
    console.error("GET DELIVERY ZONES ERROR:", error);
    if (error?.code === "ER_NO_SUCH_TABLE") {
      return res.status(500).json({
        message:
          "Server DB table missing: delivery_zones. Run backend/sql/delivery_zones_schema.sql and try again.",
      });
    }
    return res.status(500).json({ message: "Server error" });
  }
};
