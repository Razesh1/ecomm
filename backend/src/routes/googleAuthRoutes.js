import express from "express";
import passport from "passport";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { db } from "../config/db.js";
import { getRefreshCookieOptions } from "../config/security.js";

const router = express.Router();

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Start Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));

// Google OAuth callback
router.get(
  "/google/callback",
  passport.authenticate("google", { session: false }),
  async (req, res) => {
    try {
      const user = req.user;
      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(
        /\/+$/,
        ""
      );

      const refreshToken = jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, {
        expiresIn: "7d",
      });
      const hashedRefreshToken = hashToken(refreshToken);

      // One refresh token per user (simple baseline)
      await db.query("DELETE FROM refresh_tokens WHERE user_id=?", [user.id]);

      await db.query(
        `INSERT INTO refresh_tokens
         (user_id, token_hash, ip_address, user_agent, expires_at)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
        [user.id, hashedRefreshToken, req.ip, req.headers["user-agent"]]
      );

      res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

      res.redirect(`${frontendUrl}/oauth-success`);
    } catch (err) {
      console.error("GOOGLE AUTH ERROR:", err);
      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(
        /\/+$/,
        ""
      );
      res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }
  }
);

export default router;
