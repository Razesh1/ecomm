import { db } from "../config/db.js";

export const addToCart = async (req, res) => {

  const userId = req.user.id;
  const productId = req.body.productId ?? req.body.product_id;
  const quantityRaw = req.body.quantity;
  const quantity = Number.parseInt(quantityRaw, 10);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ message: "Quantity must be a positive integer" });
  }

  
  const parsedProductId = Number.parseInt(productId,10);  
  if (!Number.isInteger(parsedProductId)) {
    return res.status(400).json({ message: "Valid productId is required" });
  }

  const conn = await db.getConnection();

  try {

    await conn.beginTransaction();

    // Serialize per-user cart creation/updates to avoid duplicate carts
    await conn.query("SELECT id FROM users WHERE id=? FOR UPDATE", [userId]);

    // Lock product row
    const [productRows] = await conn.query(
      `SELECT id, stock, is_active 
       FROM products 
       WHERE id=? FOR UPDATE`,
      [parsedProductId]
    );

    if (!productRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Product not found" });
    }

    const product = productRows[0];

    if (!product.is_active) {
      await conn.rollback();
      return res.status(400).json({ message: "Product is not available" });
    }

    // Get or create cart
    const [cartRows] = await conn.query(
      "SELECT id FROM carts WHERE user_id=?",
      [userId]
    );

    let cartId;

    if (!cartRows.length) {

      const [newCart] = await conn.query(
        "INSERT INTO carts (user_id) VALUES (?)",
        [userId]
      );

      cartId = newCart.insertId;

    } else {

      cartId = cartRows[0].id;

    }

    // Check existing item
      const [itemRows] = await conn.query(
        `SELECT id, quantity 
       FROM cart_items 
       WHERE cart_id=? AND product_id=?`,
      [cartId, parsedProductId]
    );

    let newQuantity = quantity;

    if (itemRows.length) {
      newQuantity = itemRows[0].quantity + quantity;
    }

    if (newQuantity > product.stock) {
      await conn.rollback();
      return res.status(400).json({
        message: `Only ${product.stock} items available in stock`
      });
    }

    if (itemRows.length) {

      await conn.query(
        `UPDATE cart_items 
         SET quantity=? 
         WHERE id=?`,
        [newQuantity, itemRows[0].id]
      );

    } else {

      await conn.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity)
         VALUES (?, ?, ?)`,
        [cartId, parsedProductId, quantity]
      );

    }

    await conn.commit();

    res.json({ message: "Product added to cart" });

  } catch (error) {

    await conn.rollback();
    console.error(error);
    res.status(500).json({ message: "Server error" });

  } finally {
    conn.release();
  }

};



export const getCart = async (req, res) => {

  const userId = req.user.id;

  try {

    const [items] = await db.query(
      `SELECT 
        cart_items.id,
        cart_items.quantity,
        products.name,
        products.slug,
        products.price,
        products.image_url,
        products.stock,
        products.is_active,
        (products.price * cart_items.quantity) AS subtotal

       FROM carts

       JOIN cart_items 
       ON carts.id = cart_items.cart_id

       JOIN products 
       ON products.id = cart_items.product_id

       WHERE carts.user_id=?`,

      [userId]

    );

    res.json(items);

  } catch (error) {

    res.status(500).json({ message: "Server error" });

  }

};


export const updateCartItem = async (req, res) => {

  const { itemId, quantity } = req.body;
  const userId = req.user.id;
  const qty = Number.parseInt(quantity, 10);

  if (!itemId) return res.status(400).json({ message: "itemId is required" });
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ message: "Quantity must be a positive integer" });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // Serialize per-user cart mutations (avoid conflicting add/update/remove)
    await conn.query("SELECT id FROM users WHERE id=? FOR UPDATE", [userId]);

    // Lock the cart item row and fetch product_id
    const [itemRows] = await conn.query(
      `SELECT ci.id, ci.product_id
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE ci.id=? AND c.user_id=?
       FOR UPDATE`,
      [itemId, userId]
    );

    if (!itemRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Cart item not found" });
    }

    const productId = itemRows[0].product_id;

    // Lock product row for stock + availability
    const [productRows] = await conn.query(
      `SELECT stock, is_active
       FROM products
       WHERE id=?
       FOR UPDATE`,
      [productId]
    );

    if (!productRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Product not found" });
    }

    const product = productRows[0];

    if (!product.is_active) {
      await conn.rollback();
      return res.status(400).json({ message: "Product is not available" });
    }

    if (qty > product.stock) {
      await conn.rollback();
      return res.status(400).json({ message: "Quantity exceeds stock" });
    }

    await conn.query("UPDATE cart_items SET quantity=? WHERE id=?", [qty, itemId]);

    await conn.commit();
    res.json({ message: "Cart updated" });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ message: "Server error" });
  } finally {
    conn.release();
  }

};


export const removeCartItem = async (req, res) => {

  const { itemId } = req.params;
  const userId = req.user.id;

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();
    await conn.query("SELECT id FROM users WHERE id=? FOR UPDATE", [userId]);

    const [result] = await conn.query(
      `DELETE ci
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE ci.id=? AND c.user_id=?`,
      [itemId, userId]
    );

    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ message: "Cart item not found" });
    }

    await conn.commit();
    res.json({ message: "Item removed" });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ message: "Server error" });
  } finally {
    conn.release();
  }

};
