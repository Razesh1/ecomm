import { db } from "../config/db.js";

// Helper to generate slug from name
const generateSlug = (name) => {
  return name
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")           // Replace '&' with 'and'
    .replace(/[^a-z0-9]+/g, "-")    // Replace non-alphanumeric with hyphen
    .replace(/^-+|-+$/g, "");       // Remove leading/trailing hyphens
};

// ADD CATEGORY (Admin)
export const addCategory = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) return res.status(400).json({ message: "Name is required" });

    const slug = generateSlug(name);

    const [existing] = await db.query("SELECT id FROM categories WHERE slug=?", [slug]);
    if (existing.length) {
      return res.status(409).json({ message: "Category already exists" });
    }

    await db.query(
      "INSERT INTO categories (name, description, slug) VALUES (?, ?, ?)",
      [name, description, slug]
    );

    res.json({ message: "Category Added Successfully", slug });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};

// UPDATE CATEGORY (Admin)
export const updateCategory = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) return res.status(400).json({ message: "Name is required" });

    const slug = generateSlug(name);

    const [existing] = await db.query(
      "SELECT id FROM categories WHERE slug=? AND id<>?",
      [slug, req.params.id]
    );
    if (existing.length) {
      return res.status(409).json({ message: "Category slug already exists" });
    }

    await db.query(
      "UPDATE categories SET name=?, description=?, slug=? WHERE id=?",
      [name, description, slug, req.params.id]
    );

    res.json({ message: "Category Updated Successfully", slug });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// ❗ SOFT DELETE CATEGORY (Admin)
export const disableCategory = async (req, res) => {
  try {
    await db.query(
      "UPDATE categories SET is_active=0 WHERE id=?",
      [req.params.id]
    );

    res.json({ message: "Category Disabled (Soft Deleted)" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// GET ALL ACTIVE CATEGORIES (Public)
export const getAllCategories = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM categories WHERE is_active = 1");
    res.json(rows);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// GET SINGLE CATEGORY BY ID (Public)
export const getCategoryById = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM categories WHERE id=? AND is_active=1",
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.json(rows[0]);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// GET SINGLE CATEGORY BY SLUG (Public)
// Optional: useful for frontend SEO-friendly URLs
export const getCategoryBySlug = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM categories WHERE slug=? AND is_active=1",
      [req.params.slug]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    res.json(rows[0]);
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server Error" });
  }
};
