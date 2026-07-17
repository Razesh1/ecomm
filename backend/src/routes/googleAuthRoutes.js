import express from "express";
import passport from "passport";
import { db } from "../config/db.js";
import { getRefreshCookieOptions } from "../config/security.js";
import {
  getRefreshTokenDays,
  hashToken,
  issueRefreshToken,
} from "../utils/authTokens.js";

const router = express.Router();

const getFrontendUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");

// Start Google OAuth
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state: true,
  })
);

// Google OAuth callback
router.get(
  "/google/callback",
  passport.authenticate("google", { session: false }),
  async (req, res) => {
    try {
      const user = req.user;
      const frontendUrl = getFrontendUrl();
      const refreshTokenDays = getRefreshTokenDays();
      const refreshToken = issueRefreshToken(user.id);
      const hashedRefreshToken = hashToken(refreshToken);

      // One refresh token per user (simple baseline)
      await db.query("DELETE FROM refresh_tokens WHERE user_id=?", [user.id]);

      await db.query(
        `INSERT INTO refresh_tokens
         (user_id, token_hash, ip_address, user_agent, expires_at)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ${refreshTokenDays} DAY))`,
        [user.id, hashedRefreshToken, req.ip, req.headers["user-agent"]]
      );

      res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

      res.redirect(`${frontendUrl}/oauth-success`);
    } catch (err) {
      console.error("GOOGLE AUTH ERROR:", err);
      const frontendUrl = getFrontendUrl();
      res.redirect(`${frontendUrl}/login?error=oauth_failed`);
    }
  }
);

export default router;
