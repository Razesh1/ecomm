import express from "express";
import { protect, adminOnly, superAdminOnly } from "../middleware/authMiddleware.js";
import { forcePasswordChange } from "../middleware/passwordChangeMiddleware.js";
import {
  getAllUsers,
  createAdminUser,
  updateUser,
  deleteUser,
  changePassword
} from "../controllers/adminController.js";

const router = express.Router();

// ------------------------
// Password change (always allowed)
// ------------------------
router.post("/change-password", protect, changePassword);

// ------------------------
// Admin & Super Admin routes
// ------------------------
router.get("/users", protect, adminOnly, forcePasswordChange, getAllUsers);
router.put("/users/:id", protect, adminOnly, forcePasswordChange, updateUser);
router.delete("/users/:id", protect, adminOnly, forcePasswordChange, deleteUser);

// ------------------------
// Super Admin ONLY
// ------------------------
router.post("/admins", protect, superAdminOnly, createAdminUser);

export default router;
