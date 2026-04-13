import jwt from "jsonwebtoken";
import crypto from "crypto";
import { db } from "../config/db.js";
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from "../config/security.js";

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const toBool = (value) =>
  value === true || value === 1 || String(value ?? "").trim().toLowerCase() === "true";

export const refreshToken = async (req, res) => {
  const intervalDays = Number.parseInt(process.env.REFRESH_TOKEN_DAYS || "7", 10) || 7;
  const safeIntervalDays = Math.min(30, Math.max(1, intervalDays));

  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.sendStatus(401);

    // Verify first so we can reject tampered/expired tokens deterministically.
    jwt.verify(token, process.env.JWT_REFRESH_SECRET);

    const tokenHash = hashToken(token);

    const [rows] = await db.query(
      `SELECT rt.*, u.name, u.email, u.role, u.force_password_change
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash=? AND rt.expires_at>NOW() AND rt.revoked=FALSE`,
      [tokenHash]
    );

    if (!rows.length) {
      res.clearCookie("refreshToken", getClearRefreshCookieOptions());
      return res.sendStatus(403);
    }

    const tokenRecord = rows[0];

    await db.query(
      `UPDATE refresh_tokens
       SET expires_at=DATE_ADD(NOW(), INTERVAL ${safeIntervalDays} DAY), ip_address=?, user_agent=?, revoked=FALSE
       WHERE id=?`,
      [req.ip, req.headers["user-agent"] || null, tokenRecord.id]
    );

    const accessToken = jwt.sign(
      {
        id: tokenRecord.user_id,
        name: tokenRecord.name,
        email: tokenRecord.email,
        role: tokenRecord.role,
        force_password_change: toBool(tokenRecord.force_password_change),
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Keep refresh token stable and only slide expiry.
    // This avoids accidental logout on concurrent reloads/tabs.
    res.cookie("refreshToken", token, getRefreshCookieOptions());

    return res.json({ accessToken });
  } catch (err) {
    console.error("REFRESH TOKEN ERROR:", err);

    const isJwtError = err?.name === "TokenExpiredError" || err?.name === "JsonWebTokenError";
    if (isJwtError) {
      res.clearCookie("refreshToken", getClearRefreshCookieOptions());
      return res.sendStatus(403);
    }

    return res.status(500).json({ message: "Unable to refresh session right now" });
  }
};
