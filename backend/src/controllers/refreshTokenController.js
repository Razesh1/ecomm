import jwt from "jsonwebtoken";
import { db } from "../config/db.js";
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from "../config/security.js";
import {
  getRefreshTokenDays,
  hashToken,
  issueRefreshToken,
} from "../utils/authTokens.js";

const toBool = (value) =>
  value === true || value === 1 || String(value ?? "").trim().toLowerCase() === "true";

export const refreshToken = async (req, res) => {
  const safeIntervalDays = getRefreshTokenDays();

  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.sendStatus(401);

    // Verify first so we can reject tampered/expired tokens deterministically.
    jwt.verify(token, process.env.JWT_REFRESH_SECRET);

    const tokenHash = hashToken(token);
    const conn = await db.getConnection();

    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        `SELECT rt.*, u.name, u.email, u.role, u.force_password_change
         FROM refresh_tokens rt
         JOIN users u ON u.id = rt.user_id
         WHERE rt.token_hash=? AND rt.expires_at>NOW() AND rt.revoked=FALSE
         FOR UPDATE`,
        [tokenHash]
      );

      if (!rows.length) {
        await conn.rollback();
        res.clearCookie("refreshToken", getClearRefreshCookieOptions());
        return res.sendStatus(403);
      }

      const tokenRecord = rows[0];
      const nextRefreshToken = issueRefreshToken(tokenRecord.user_id);
      const nextRefreshTokenHash = hashToken(nextRefreshToken);

      // Rotate the refresh token on every use so a stolen token cannot be replayed.
      await conn.query("DELETE FROM refresh_tokens WHERE id=?", [tokenRecord.id]);
      await conn.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, ip_address, user_agent, expires_at, revoked)
         VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ${safeIntervalDays} DAY), FALSE)`,
        [
          tokenRecord.user_id,
          nextRefreshTokenHash,
          req.ip,
          req.headers["user-agent"] || null,
        ]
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

      await conn.commit();

      res.cookie("refreshToken", nextRefreshToken, getRefreshCookieOptions());
      return res.json({ accessToken });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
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
