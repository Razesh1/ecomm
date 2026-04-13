import express from "express";
import {
    addCategory,
    updateCategory,
    disableCategory,
    getAllCategories,
    getCategoryById
} from "../controllers/categoryController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// ADMIN ROUTES
router.post("/", protect, adminOnly, addCategory);
router.put("/:id", protect, adminOnly, updateCategory);
router.delete("/:id", protect, adminOnly, disableCategory);  // soft delete

// PUBLIC ROUTES
router.get("/", getAllCategories);
router.get("/:id", getCategoryById);

export default router;
