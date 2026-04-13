import { db } from "../config/db.js";
import {
  decodeEsewaData,
  fetchEsewaStatus,
  getFrontendBaseUrl,
  verifyEsewaResponseSignature,
} from "../utils/esewa.js";

const parseIntSafe = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) ? n : null;
};

const normalizeGatewayStatus = (value) => String(value || "").trim().toUpperCase();

let cachedOrderPaymentsColumns = null;
let cachedOrderPaymentsColumnMeta = null;

const getOrderPaymentsColumns = async () => {
  if (cachedOrderPaymentsColumns) return cachedOrderPaymentsColumns;
  const [rows] = await db.query("SHOW COLUMNS FROM order_payments");
  cachedOrderPaymentsColumnMeta = rows;
  cachedOrderPaymentsColumns = new Set(rows.map((r) => String(r.Field || "").toLowerCase()));
  return cachedOrderPaymentsColumns;
};

const hasColumn = (columns, name) => columns.has(String(name || "").toLowerCase());

const getStatusEnumValues = async () => {
  if (!cachedOrderPaymentsColumnMeta) {
    await getOrderPaymentsColumns();
  }
  const statusRow = (cachedOrderPaymentsColumnMeta || []).find(
    (r) => String(r.Field || "").toLowerCase() === "status"
  );
  const type = String(statusRow?.Type || "");
  const values = new Set();
  const m = type.match(/^enum\((.*)\)$/i);
  if (!m) return values;
  const matches = m[1].match(/'([^']*)'/g) || [];
  for (const item of matches) {
    values.add(item.slice(1, -1));
  }
  return values;
};

const coerceStatusForSchema = async (status) => {
  const desired = String(status || "").toLowerCase();
  const allowed = await getStatusEnumValues();
  if (!allowed.size || allowed.has(desired)) return desired;

  if ((desired === "failed" || desired === "refunded") && allowed.has("cancelled")) {
    return "cancelled";
  }
  if (desired === "pending" && allowed.has("initiated")) {
    return "initiated";
  }
  if (allowed.has("pending")) return "pending";
  if (allowed.has("initiated")) return "initiated";

  const first = allowed.values().next().value;
  return first || desired;
};

const isEsewaPaymentRow = (provider, pid) => {
  const p = String(provider || "").trim().toLowerCase();
  const paymentId = String(pid || "").trim().toLowerCase();
  if (p === "esewa") return true;
  // Backward-compat: older schema used enum('cod','qr') and stores unknown enum as ''.
  return !p && paymentId.startsWith("order-");
};

const firstNonEmpty = (...values) => {
  for (const v of values) {
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return "";
};

const extractOrderIdFromTransactionUuid = (transactionUuid) => {
  const tx = String(transactionUuid || "").trim();
  const m = tx.match(/^order-(\d+)-/i);
  if (!m) return null;
  const id = Number.parseInt(m[1], 10);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const sanitizeTransactionUuid = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const primary = raw.split("?")[0].split("&")[0].trim();
  try {
    return decodeURIComponent(primary).trim();
  } catch {
    return primary;
  }
};

const extractTransactionUuid = ({ req, payload }) => {
  const raw = firstNonEmpty(
    payload?.transaction_uuid,
    payload?.transactionUuid,
    payload?.pid,
    req?.params?.transactionUuid,
    req?.query?.transaction_uuid,
    req?.query?.transactionUuid,
    req?.query?.pid,
    req?.body?.transaction_uuid,
    req?.body?.transactionUuid,
    req?.body?.pid
  );
  return sanitizeTransactionUuid(raw);
};

const extractOrderId = ({ req, payload, transactionUuid }) => {
  const fromQuery = parseIntSafe(
    firstNonEmpty(
      req?.params?.orderId,
      req?.params?.order_id,
      req?.params?.oid,
      req?.query?.orderId,
      req?.query?.order_id,
      req?.query?.oid,
      req?.body?.orderId,
      req?.body?.order_id,
      req?.body?.oid
    )
  );
  if (fromQuery) return fromQuery;

  const fromPayload = parseIntSafe(
    firstNonEmpty(payload?.order_id, payload?.orderId, payload?.oid, payload?.purchase_order_id)
  );
  if (fromPayload) return fromPayload;

  return extractOrderIdFromTransactionUuid(transactionUuid);
};

const redirectToPaymentResult = (res, { status, orderId, message }) => {
  const query = new URLSearchParams();
  query.set("status", status === "success" ? "success" : "failed");
  if (orderId) query.set("orderId", String(orderId));
  if (message) query.set("message", String(message));
  res.redirect(`${getFrontendBaseUrl()}/payment/result?${query.toString()}`);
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

const readOrderWithLatestEsewaPayment = async (orderId) => {
  const columns = await getOrderPaymentsColumns();
  const selectRefId = hasColumn(columns, "ref_id") ? "op.ref_id" : "NULL AS ref_id";
  const selectUpdatedAt = hasColumn(columns, "updated_at")
    ? "op.updated_at AS payment_updated_at"
    : "NULL AS payment_updated_at";

  const [rows] = await db.query(
    `SELECT
        o.id AS order_id,
        o.user_id,
        o.status AS order_status,
        o.total_amount,
        o.currency,
        op.id AS payment_id,
        op.provider,
        op.pid,
        op.status AS payment_status,
        op.amount,
        op.currency AS payment_currency,
        ${selectRefId},
        ${selectUpdatedAt}
     FROM orders o
     LEFT JOIN order_payments op
       ON op.id = (
         SELECT op2.id
         FROM order_payments op2
         WHERE op2.order_id = o.id
           AND (
             LOWER(COALESCE(op2.provider, ''))='esewa'
             OR (COALESCE(op2.provider, '')='' AND op2.pid LIKE 'order-%')
           )
         ORDER BY op2.id DESC
         LIMIT 1
       )
     WHERE o.id=?
     LIMIT 1`,
    [orderId]
  );
  return rows[0] || null;
};

const readPaymentByTransactionUuid = async (transactionUuid) => {
  const columns = await getOrderPaymentsColumns();
  const selectRefId = hasColumn(columns, "ref_id") ? "op.ref_id" : "NULL AS ref_id";

  const [rows] = await db.query(
    `SELECT
        op.id AS payment_id,
        op.order_id,
        op.provider,
        op.pid,
        op.status AS payment_status,
        op.amount,
        op.currency AS payment_currency,
        ${selectRefId},
        o.user_id,
        o.status AS order_status,
        o.total_amount,
        o.currency AS order_currency
     FROM order_payments op
     JOIN orders o ON o.id = op.order_id
     WHERE op.pid=?
       AND (
         LOWER(COALESCE(op.provider, ''))='esewa'
         OR (COALESCE(op.provider, '')='' AND op.pid LIKE 'order-%')
       )
     ORDER BY op.id DESC
     LIMIT 1`,
    [transactionUuid]
  );
  return rows[0] || null;
};

const resolvePaymentUpdateFromGateway = (gatewayStatus) => {
  const status = normalizeGatewayStatus(gatewayStatus);

  if (status === "COMPLETE") {
    return {
      nextPaymentStatus: "verified",
      markOrderPaid: true,
      redirectStatus: "success",
      message: "Payment verified successfully.",
      eventType: "paid",
    };
  }

  if (status === "PENDING" || status === "AMBIGUOUS") {
    return {
      nextPaymentStatus: "pending",
      markOrderPaid: false,
      redirectStatus: "failed",
      message: "Payment is still pending. Please check again shortly.",
      eventType: "payment_pending",
    };
  }

  if (status === "FULL_REFUND" || status === "PARTIAL_REFUND") {
    return {
      nextPaymentStatus: "refunded",
      markOrderPaid: false,
      redirectStatus: "failed",
      message: "Payment was refunded.",
      eventType: "payment_refunded",
    };
  }

  if (status === "CANCELED" || status === "NOT_FOUND") {
    return {
      nextPaymentStatus: "failed",
      markOrderPaid: false,
      redirectStatus: "failed",
      message: "Payment was not completed.",
      eventType: "payment_failed",
    };
  }

  return {
    nextPaymentStatus: "pending",
    markOrderPaid: false,
    redirectStatus: "failed",
    message: "Unable to confirm payment right now.",
    eventType: "payment_pending",
  };
};

const syncPaymentByTransactionUuid = async ({ transactionUuid, callbackPayload = null, actorUserId = null }) => {
  const txUuid = sanitizeTransactionUuid(transactionUuid);
  const payment = await readPaymentByTransactionUuid(txUuid);
  if (!payment) {
    return {
      found: false,
      orderId: null,
      redirectStatus: "failed",
      message: "Payment record not found.",
    };
  }

  const gatewayStatusData = await fetchEsewaStatus({
    transactionUuid: txUuid,
    totalAmount: payment.amount ?? payment.total_amount,
  });

  const callbackSignatureValid = verifyEsewaResponseSignature(callbackPayload);
  const callbackStatus = callbackSignatureValid ? normalizeGatewayStatus(callbackPayload?.status) : "";
  const checkedStatus = normalizeGatewayStatus(gatewayStatusData?.status);
  const effectiveStatus = checkedStatus || callbackStatus || "";

  const updatePlan = resolvePaymentUpdateFromGateway(effectiveStatus);
  if (!effectiveStatus) {
    updatePlan.nextPaymentStatus = String(payment.payment_status || "pending").toLowerCase();
  }

  const refId =
    gatewayStatusData?.ref_id ||
    gatewayStatusData?.refId ||
    callbackPayload?.transaction_code ||
    callbackPayload?.ref_id ||
    null;

  const rawReturn = JSON.stringify({
    callback: callbackPayload || null,
    callback_signature_valid: callbackSignatureValid,
    status_check: gatewayStatusData || null,
  });

  const columns = await getOrderPaymentsColumns();
  const schemaSafeStatus = await coerceStatusForSchema(updatePlan.nextPaymentStatus);
  const setParts = ["status=?"];
  const setValues = [schemaSafeStatus];
  if (hasColumn(columns, "ref_id")) {
    setParts.push("ref_id=?");
    setValues.push(refId);
  }
  if (hasColumn(columns, "raw_return")) {
    setParts.push("raw_return=?");
    setValues.push(rawReturn);
  }
  setValues.push(payment.payment_id);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [payRows] = await conn.query(
      `SELECT id, status, order_id
       FROM order_payments
       WHERE id=?
       FOR UPDATE`,
      [payment.payment_id]
    );

    if (!payRows.length) {
      await conn.rollback();
      return {
        found: false,
        orderId: payment.order_id,
        redirectStatus: "failed",
        message: "Payment record not found.",
      };
    }

    const [orderRows] = await conn.query(
      `SELECT id, status
       FROM orders
       WHERE id=?
       FOR UPDATE`,
      [payment.order_id]
    );

    if (!orderRows.length) {
      await conn.rollback();
      return {
        found: false,
        orderId: payment.order_id,
        redirectStatus: "failed",
        message: "Order not found.",
      };
    }

    const previousPaymentStatus = String(payRows[0].status || "").toLowerCase();
    const previousOrderStatus = String(orderRows[0].status || "").toLowerCase();

    await conn.query(`UPDATE order_payments SET ${setParts.join(", ")} WHERE id=?`, setValues);

    let orderMarkedPaid = false;
    if (updatePlan.markOrderPaid) {
      const [orderUpdate] = await conn.query(
        `UPDATE orders
         SET status='paid'
         WHERE id=? AND status IN ('payment_pending', 'placed', 'processing')`,
        [payment.order_id]
      );
      orderMarkedPaid = Boolean(orderUpdate.affectedRows);
    }

    const shouldLogEvent =
      previousPaymentStatus !== schemaSafeStatus ||
      (updatePlan.markOrderPaid && previousOrderStatus !== "paid" && orderMarkedPaid);

    if (shouldLogEvent) {
      await insertOrderEvent(conn, {
        orderId: payment.order_id,
        eventType: updatePlan.eventType,
        message:
          updatePlan.redirectStatus === "success"
            ? `eSewa payment verified${refId ? ` (${refId})` : ""}`
            : `eSewa status: ${effectiveStatus || "UNKNOWN"}`,
        actorUserId,
      });
    }

    await conn.commit();

    return {
      found: true,
      orderId: payment.order_id,
      redirectStatus: updatePlan.redirectStatus,
      message: updatePlan.message,
      gatewayStatus: effectiveStatus || null,
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const syncPaymentByOrderId = async ({ orderId, callbackPayload = null, actorUserId = null }) => {
  const resolvedOrderId = parseIntSafe(orderId);
  if (!resolvedOrderId) {
    return {
      found: false,
      orderId: null,
      redirectStatus: "failed",
      message: "Payment record not found.",
    };
  }

  const row = await readOrderWithLatestEsewaPayment(resolvedOrderId);
  if (!row || !row.payment_id || !isEsewaPaymentRow(row.provider, row.pid) || !row.pid) {
    return {
      found: false,
      orderId: resolvedOrderId,
      redirectStatus: "failed",
      message: "Payment record not found.",
    };
  }

  return syncPaymentByTransactionUuid({
    transactionUuid: row.pid,
    callbackPayload,
    actorUserId,
  });
};

export const esewaSuccessCallback = async (req, res) => {
  const payload = decodeEsewaData(req.query?.data);
  const transactionUuid = extractTransactionUuid({ req, payload });
  const callbackOrderId = extractOrderId({ req, payload, transactionUuid });

  try {
    let sync = null;
    if (transactionUuid) {
      sync = await syncPaymentByTransactionUuid({
        transactionUuid,
        callbackPayload: payload,
        actorUserId: null,
      });
    } else if (callbackOrderId) {
      sync = await syncPaymentByOrderId({
        orderId: callbackOrderId,
        callbackPayload: payload,
        actorUserId: null,
      });
    } else {
      return redirectToPaymentResult(res, {
        status: "failed",
        message: "Missing transaction id from eSewa callback.",
      });
    }

    return redirectToPaymentResult(res, {
      status: sync.redirectStatus,
      orderId: sync.orderId || callbackOrderId,
      message: sync.message,
    });
  } catch (error) {
    console.error("ESEWA SUCCESS CALLBACK ERROR:", error);
    return redirectToPaymentResult(res, {
      status: "failed",
      orderId: callbackOrderId,
      message: "Unable to verify payment right now.",
    });
  }
};

export const esewaFailureCallback = async (req, res) => {
  const payload = decodeEsewaData(req.query?.data);
  const transactionUuid = extractTransactionUuid({ req, payload });
  const callbackOrderId = extractOrderId({ req, payload, transactionUuid });

  try {
    let sync = null;
    if (transactionUuid) {
      sync = await syncPaymentByTransactionUuid({
        transactionUuid,
        callbackPayload: payload,
        actorUserId: null,
      });
    } else if (callbackOrderId) {
      sync = await syncPaymentByOrderId({
        orderId: callbackOrderId,
        callbackPayload: payload,
        actorUserId: null,
      });
    } else {
      return redirectToPaymentResult(res, {
        status: "failed",
        message: "Payment was not completed.",
      });
    }

    return redirectToPaymentResult(res, {
      status: sync.redirectStatus,
      orderId: sync.orderId || callbackOrderId,
      message: sync.message,
    });
  } catch (error) {
    console.error("ESEWA FAILURE CALLBACK ERROR:", error);
    return redirectToPaymentResult(res, {
      status: "failed",
      orderId: callbackOrderId,
      message: "Unable to verify payment right now.",
    });
  }
};

export const getEsewaPaymentStatusByOrder = async (req, res) => {
  const orderId = parseIntSafe(req.params.orderId);
  if (!orderId) return res.status(400).json({ message: "Invalid order id" });

  const requesterId = req.user.id;
  const isAdmin = ["admin", "super_admin"].includes(req.user.role);

  try {
    const row = await readOrderWithLatestEsewaPayment(orderId);
    if (!row) return res.status(404).json({ message: "Order not found" });

    if (!isAdmin && row.user_id !== requesterId) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if (!row.payment_id || !isEsewaPaymentRow(row.provider, row.pid)) {
      return res.status(404).json({ message: "No eSewa payment found for this order" });
    }

    const paymentStatus = String(row.payment_status || "").toLowerCase();
    if (["initiated", "pending"].includes(paymentStatus) && row.pid) {
      await syncPaymentByTransactionUuid({
        transactionUuid: row.pid,
        callbackPayload: null,
        actorUserId: requesterId,
      });
    }

    const refreshed = await readOrderWithLatestEsewaPayment(orderId);
    if (!refreshed || !refreshed.payment_id) {
      return res.status(404).json({ message: "No eSewa payment found for this order" });
    }

    return res.json({
      order: {
        id: refreshed.order_id,
        status: refreshed.order_status,
        total_amount: refreshed.total_amount,
        currency: refreshed.currency,
      },
      payment: {
        provider: "esewa",
        status: refreshed.payment_status,
        pid: refreshed.pid,
        ref_id: refreshed.ref_id,
        amount: refreshed.amount,
        currency: refreshed.payment_currency,
        updated_at: refreshed.payment_updated_at,
      },
    });
  } catch (error) {
    console.error("GET ESEWA PAYMENT STATUS ERROR:", error);
    if (error?.code === "ER_NO_SUCH_TABLE") {
      return res.status(500).json({
        message: "Server DB table missing: order_payments. Run backend/sql/payments_schema.sql and try again.",
      });
    }
    return res.status(500).json({ message: "Server error" });
  }
};
