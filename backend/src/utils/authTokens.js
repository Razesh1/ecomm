import crypto from "crypto";
import jwt from "jsonwebtoken";

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const getRefreshTokenDays = () => {
  const configuredDays = Number.parseInt(process.env.REFRESH_TOKEN_DAYS || "7", 10) || 7;
  return Math.min(30, Math.max(1, configuredDays));
};

export const issueRefreshToken = (userId) =>
  jwt.sign(
    { id: userId, jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: `${getRefreshTokenDays()}d` }
  );
