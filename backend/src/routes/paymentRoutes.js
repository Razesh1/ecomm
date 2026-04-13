import express from "express";
import {
  esewaFailureCallback,
  esewaSuccessCallback,
  getEsewaPaymentStatusByOrder,
} from "../controllers/paymentController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/esewa/success/:orderId/:transactionUuid", esewaSuccessCallback);
router.get("/esewa/failure/:orderId/:transactionUuid", esewaFailureCallback);
router.post("/esewa/success/:orderId/:transactionUuid", esewaSuccessCallback);
router.post("/esewa/failure/:orderId/:transactionUuid", esewaFailureCallback);
router.get("/esewa/success", esewaSuccessCallback);
router.get("/esewa/failure", esewaFailureCallback);
router.post("/esewa/success", esewaSuccessCallback);
router.post("/esewa/failure", esewaFailureCallback);
router.get("/esewa/status/:orderId", protect, getEsewaPaymentStatusByOrder);

export default router;
