import express from "express";
import { register, login, logout, verifyEmail, loginLimiter } from "../controllers/authController.js";
import { refreshToken } from "../controllers/refreshTokenController.js";
import { getMe, protect } from "../middleware/authMiddleware.js";



const router = express.Router();

router.post("/register", register);
// Verify email
router.get("/verify-email", verifyEmail);
router.post("/login", loginLimiter, login);
router.get("/refresh", refreshToken); // Backward-compatible GET refresh
router.post("/refresh", refreshToken);
router.post("/logout", logout);
router.get("/me", protect, getMe);


export default router;
