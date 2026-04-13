import express from "express";
import {
  getAllOrdersAdmin,
  cancelMyOrder,
  getDeliveryZones,
  getOrderEvents,
  getMyOrders,
  getOrderById,
  placeOrder,
  updateOrderFulfillment,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";


const router = express.Router();

// Public (for showing delivery fees/ETA)
router.get("/delivery/zones", getDeliveryZones);

// Must be logged in
router.post("/checkout", protect, placeOrder);
router.get("/my", protect, getMyOrders);
router.get("/:id/events", protect, getOrderEvents);
router.put("/:id/cancel", protect, cancelMyOrder);
router.get("/admin/all", protect, adminOnly, getAllOrdersAdmin);
router.put("/admin/:id/status", protect, adminOnly, updateOrderStatus);
router.put("/admin/:id/fulfillment", protect, adminOnly, updateOrderFulfillment);
router.get("/:id", protect, getOrderById);

export default router;
