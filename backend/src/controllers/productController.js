import { db } from "../config/db.js";
import fs from "fs";
import path from "path";
import { uploadsDir } from "../config/paths.js";

const generateSlug = (text) =>
  String(text)
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parseIntSafe = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) ? n : null;
};

const parsePrice = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const normalizeUploadPath = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const match = raw.match(/^\/uploads\/([A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|gif))$/i);
  return match ? `/uploads/${match[1]}` : null;
};

// -------------------- ADD PRODUCT (Admin) --------------------
export const addProduct = async (req, res) => {
  try {
    const { name, price, description, category_id, stock } = req.body;

    const normalizedName = String(name ?? "").trim();
    if (!normalizedName) return res.status(400).json({ message: "Name is required" });

    const parsedCategoryId = parseIntSafe(category_id);
    if (!parsedCategoryId) {
      return res.status(400).json({ message: "Valid category_id is required" });
    }

    const parsedPrice = parsePrice(price);
    if (parsedPrice == null || parsedPrice < 0) {
      return res.status(400).json({ message: "Valid price is required" });
    }

    const parsedStock =
      stock === undefined || stock === null || stock === "" ? 0 : parseIntSafe(stock);
    if (parsedStock == null || parsedStock < 0) {
      return res.status(400).json({ message: "Stock must be a non-negative integer" });
    }

    const [category] = await db.query(
      "SELECT id FROM categories WHERE id=? AND is_active=1",
      [parsedCategoryId]
    );
    if (category.length === 0) {
      return res.status(400).json({ message: "Invalid or inactive category" });
    }

    const slug = generateSlug(normalizedName);
    const [existingSlug] = await db.query("SELECT id FROM products WHERE slug=?", [slug]);
    if (existingSlug.length) {
      return res.status(409).json({ message: "A product with this name already exists" });
    }

    const image_url = req.file ? `/uploads/${req.file.filename}` : null;

    await db.query(
      "INSERT INTO products (name, price, description, category_id, stock, image_url, slug) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        normalizedName,
        parsedPrice,
        description ?? null,
        parsedCategoryId,
        parsedStock,
        image_url,
        slug,
      ]
    );

    res.json({ message: "Product added successfully", slug });
  } catch (error) {
    console.error("Add product error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- GET ALL PRODUCTS (Public) --------------------
export const getProducts = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        p.id,
        p.name,
        p.price,
        p.slug,
        p.image_url,
        p.stock,
        c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND c.is_active = 1
      ORDER BY p.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error("Get products error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- GET SINGLE PRODUCT BY ID --------------------
export const getProductById = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      `
      SELECT 
        p.id,
        p.name,
        p.price,
        p.image_url,
        p.stock,
        p.slug,
        p.description,
        c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.id=? AND p.is_active = 1 AND c.is_active = 1
    `,
      [id]
    );

    if (rows.length === 0) return res.status(404).json({ message: "Product not found" });
    res.json(rows[0]);
  } catch (error) {
    console.error("Get product by ID error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- GET SINGLE PRODUCT BY SLUG (Public) --------------------
export const getProductBySlug = async (req, res) => {
  const { slug } = req.params;
  try {
    const [rows] = await db.query(
      `
      SELECT p.*, c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.slug=? AND p.is_active = 1 AND c.is_active = 1
    `,
      [slug]
    );

    if (rows.length === 0) return res.status(404).json({ message: "Product not found" });
    res.json(rows[0]);
  } catch (error) {
    console.error("Get product by slug error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- UPDATE PRODUCT (Partial / PATCH style) --------------------
export const updateProduct = async (req, res) => {
  try {
    const { name, price, description, category_id, stock } = req.body;
    const productId = req.params.id;

    const [existingRows] = await db.query("SELECT * FROM products WHERE id=?", [productId]);
    if (existingRows.length === 0) return res.status(404).json({ message: "Product not found" });
    const existing = existingRows[0];

    let validCategoryId = existing.category_id;
    if (category_id !== undefined && category_id !== null && category_id !== "") {
      const parsedCategoryId = parseIntSafe(category_id);
      if (!parsedCategoryId) return res.status(400).json({ message: "Invalid category_id" });

      const [catRows] = await db.query(
        "SELECT id FROM categories WHERE id=? AND is_active=1",
        [parsedCategoryId]
      );
      if (catRows.length === 0) {
        return res.status(400).json({ message: "Invalid or inactive category" });
      }
      validCategoryId = parsedCategoryId;
    }

    let image_url = existing.image_url;
    if (req.file) {
      image_url = `/uploads/${req.file.filename}`;
      if (existing.image_url) {
        const oldPath = path.join(uploadsDir, path.basename(existing.image_url));
        fs.unlink(oldPath, (err) => {
          if (err) console.warn("Failed to delete old image:", err.message);
        });
      }
    } else if (req.body.image_url) {
      const safeImageUrl = normalizeUploadPath(req.body.image_url);
      if (!safeImageUrl) {
        return res.status(400).json({ message: "Invalid image URL" });
      }
      image_url = safeImageUrl;
    }

    const updatedName =
      name != null && String(name).trim().length > 0 ? String(name).trim() : existing.name;

    const updatedPrice =
      price !== undefined && price !== null && price !== "" ? parsePrice(price) : existing.price;
    if (price !== undefined && (updatedPrice == null || updatedPrice < 0)) {
      return res.status(400).json({ message: "Invalid price" });
    }

    const updatedDescription = description != null ? description : existing.description;

    const updatedStock =
      stock !== undefined && stock !== null && stock !== "" ? parseIntSafe(stock) : existing.stock;
    if (stock !== undefined && (updatedStock == null || updatedStock < 0)) {
      return res.status(400).json({ message: "Stock must be a non-negative integer" });
    }

    const updatedSlug = generateSlug(updatedName);
    const [slugRows] = await db.query("SELECT id FROM products WHERE slug=? AND id<>?", [
      updatedSlug,
      productId,
    ]);
    if (slugRows.length) {
      return res.status(409).json({ message: "Another product already uses this name" });
    }

    await db.query(
      `UPDATE products SET 
        name=?,
        price=?,
        description=?,
        category_id=?,
        stock=?,
        image_url=?,
        slug=?
      WHERE id=?`,
      [
        updatedName,
        updatedPrice,
        updatedDescription,
        validCategoryId,
        updatedStock,
        image_url,
        updatedSlug,
        productId,
      ]
    );

    res.json({ message: "Product updated successfully", slug: updatedSlug });
  } catch (error) {
    console.error("Update product error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- SOFT DELETE PRODUCT --------------------
export const deleteProduct = async (req, res) => {
  try {
    const [result] = await db.query("UPDATE products SET is_active = 0 WHERE id = ?", [
      req.params.id,
    ]);
    if (result.affectedRows === 0) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted successfully (soft delete)" });
  } catch (error) {
    console.error("Delete product error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- RESTORE PRODUCT --------------------
export const restoreProduct = async (req, res) => {
  try {
    const [result] = await db.query("UPDATE products SET is_active = 1 WHERE id = ?", [
      req.params.id,
    ]);
    if (result.affectedRows === 0) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product restored successfully" });
  } catch (error) {
    console.error("Restore product error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- GET ALL DELETED PRODUCTS --------------------
export const getDeletedProducts = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 0
    `);
    res.json(rows);
  } catch (error) {
    console.error("Get deleted products error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- GET ALL PRODUCTS FOR ADMIN --------------------
export const getAllProductsForAdmin = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      ORDER BY p.is_active DESC, p.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error("Get all products error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// -------------------- SEARCH PRODUCTS --------------------
export const searchProducts = async (req, res) => {
  try {
    const { q, min, max, sort, page = 1, limit = 10 } = req.query;
    if (!q) return res.status(400).json({ message: "Search query is required" });

    let sql =
      "SELECT id, name, price, image_url, stock, slug FROM products WHERE is_active=1 AND name LIKE ?";
    const params = [`%${q}%`];

    const parsedMin = min !== undefined ? parsePrice(min) : null;
    const parsedMax = max !== undefined ? parsePrice(max) : null;

    if (min !== undefined && (parsedMin == null || parsedMin < 0)) {
      return res.status(400).json({ message: "Invalid min price" });
    }
    if (max !== undefined && (parsedMax == null || parsedMax < 0)) {
      return res.status(400).json({ message: "Invalid max price" });
    }

    if (parsedMin != null) {
      sql += " AND price >= ?";
      params.push(parsedMin);
    }
    if (parsedMax != null) {
      sql += " AND price <= ?";
      params.push(parsedMax);
    }

    if (sort === "price_asc") sql += " ORDER BY price ASC";
    if (sort === "price_desc") sql += " ORDER BY price DESC";
    if (sort === "newest") sql += " ORDER BY created_at DESC";

    const safeLimit = Math.min(50, Math.max(1, parseIntSafe(limit) ?? 10));
    const safePage = Math.max(1, parseIntSafe(page) ?? 1);
    const offset = (safePage - 1) * safeLimit;

    sql += " LIMIT ? OFFSET ?";
    params.push(safeLimit, offset);

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error("Search products error:", error);
    res.status(500).json({ message: "Search failed" });
  }
};
