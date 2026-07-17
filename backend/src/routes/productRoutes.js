import express from "express";
import {
  addProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getDeletedProducts,
  getAllProductsForAdmin,
  restoreProduct,
  searchProducts,
  getProductBySlug
} from "../controllers/productController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/upload.js";

const router = express.Router();

// Admin routes
router.post("/", protect, adminOnly, upload.single("image"), addProduct);
router.put("/:id", protect, adminOnly, upload.single("image"), updateProduct);
router.delete("/:id", protect, adminOnly, deleteProduct);
router.get("/deleted", protect, adminOnly, getDeletedProducts);
router.get("/all", protect, adminOnly, getAllProductsForAdmin);
router.put("/:id/restore", protect, adminOnly, restoreProduct);


// Public routes
router.get("/search", searchProducts);
router.get("/", getProducts);
router.get("/slug/:slug", getProductBySlug);
router.get("/:id", getProductById);

export default router;








