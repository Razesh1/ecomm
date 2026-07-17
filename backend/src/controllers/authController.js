import { db } from "../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";
import rateLimit from "express-rate-limit";
import { transporter } from "../utils/email.js";
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from "../config/security.js";
import {
  getRefreshTokenDays,
  hashToken,
  issueRefreshToken,
} from "../utils/authTokens.js";

const formatToMySQL = (date) => {
  return `${date.getFullYear()}-${(date.getMonth() + 1)
    .toString()
    .padStart(2, "0")}-${date
    .getDate()
    .toString()
    .padStart(2, "0")} ${date
    .getHours()
    .toString()
    .padStart(2, "0")}:${date
    .getMinutes()
    .toString()
    .padStart(2, "0")}:${date.getSeconds().toString().padStart(2, "0")}`;
};

const toBool = (value) =>
  value === true || value === 1 || String(value ?? "").trim().toLowerCase() === "true";

export const register = async (req, res) => {
  const connection = await db.getConnection();

  try {
    let { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    name = String(name).trim();
    email = String(email).trim().toLowerCase();
    password = String(password);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format." });
    }

    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        message: "Password must contain uppercase, lowercase, number, and special character.",
      });
    }

    await connection.beginTransaction();

    const [existing] = await connection.query("SELECT id FROM users WHERE email=?", [
      email,
    ]);
    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [userResult] = await connection.query(
      `INSERT INTO users (name, email, password, role, provider, isVerified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, hashedPassword, "customer", "local", 0]
    );

    const userId = userResult.insertId;

    const token = randomBytes(32).toString("hex");
    const expiresAt = formatToMySQL(new Date(Date.now() + 24 * 60 * 60 * 1000));

    await connection.query(
      `INSERT INTO email_verifications (userId, token, expiresAt)
       VALUES (?, ?, ?)`,
      [userId, token, expiresAt]
    );

    await connection.commit();

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(
      /\/+$/,
      ""
    );
    const verificationLink = `${frontendUrl}/verify-email?token=${token}`;

    try {
      await transporter.sendMail({
        from: `"Your App Name" <${process.env.SMTP_USER}>`,
        to: email,
        subject: "Verify your email",
        html: `
          <h2>Hello ${name}</h2>
          <p>Thank you for registering. Click the link below to verify your email:</p>
          <a href="${verificationLink}">Verify Email</a>
          <p>This link will expire in 24 hours.</p>
        `,
      });
    } catch (mailErr) {
      console.error("VERIFY EMAIL SEND ERROR:", mailErr);
      // User is created; email delivery can fail in real-world. Keep response successful.
    }

    return res.status(201).json({
      message: "Registration successful! Please check your email to verify your account.",
    });
  } catch (err) {
    await connection.rollback();
    console.error("REGISTER ERROR:", err);
    return res.status(500).json({ message: "Registration failed. Please try again." });
  } finally {
    connection.release();
  }
};

export const verifyEmail = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { token } = req.query;
    if (!token) {
      return res.status(400).json({ message: "Missing token" });
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT ev.userId, ev.expiresAt, u.isVerified
       FROM email_verifications ev
       JOIN users u ON u.id = ev.userId
       WHERE ev.token = ?`,
      [token]
    );

    // Token already used or deleted
    if (!rows.length) {
      await connection.commit();
      return res.json({ message: "Email already verified" });
    }

    const { userId, expiresAt, isVerified } = rows[0];

    if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
      await connection.query("DELETE FROM email_verifications WHERE token = ?", [token]);
      await connection.commit();
      return res.status(400).json({ message: "Verification link expired" });
    }

    if (!isVerified) {
      await connection.query("UPDATE users SET isVerified = 1 WHERE id = ?", [userId]);
    }

    await connection.query("DELETE FROM email_verifications WHERE userId = ?", [userId]);
    await connection.commit();

    return res.json({ message: "Email verified successfully" });
  } catch (err) {
    await connection.rollback();
    console.error("VERIFY EMAIL ERROR:", err);
    return res.status(500).json({ message: "Server error" });
  } finally {
    connection.release();
  }
};

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: "Too many login attempts, please try again later."},
});

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [rows] = await db.query("SELECT * FROM users WHERE email=?", [normalizedEmail]);
    const user = rows[0];

    
    if (!user) return res.status(401).json({ message: "Invalid credentials." });

    // Avoid local login for OAuth-only accounts
    if (!user.password) return res.status(401).json({ message: "Invalid credentials." });

    // Enforce email verification for local accounts
    if (user.provider === "local" && !user.isVerified) {
      return res.status(403).json({ message: "Please verify your email before logging in." });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials." });

    const forcePasswordChange = toBool(user.force_password_change);

    const accessToken = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        force_password_change: forcePasswordChange,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    const refreshTokenDays = getRefreshTokenDays();
    const refreshToken = issueRefreshToken(user.id);
    const tokenHash = hashToken(refreshToken);

    // One refresh token per user (simple baseline)
    await db.query("DELETE FROM refresh_tokens WHERE user_id=?", [user.id]);

    await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ${refreshTokenDays} DAY))`,
      [user.id, tokenHash, req.ip, req.headers["user-agent"]]
    );

    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

    return res.json({
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        force_password_change: forcePasswordChange,
      },
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

export const logout = async (req, res) => {

  try {
    const token = req.cookies.refreshToken;
    if (token) {      
      const tokenHash = hashToken(token);
      await db.query("DELETE FROM refresh_tokens WHERE token_hash=?", [tokenHash]);
    }

    res.clearCookie("refreshToken", getClearRefreshCookieOptions());
    return res.json({ message: "Logged out successfully" });


  } catch (err) {
    console.error("LOGOUT ERROR:", err);
    return res.status(500).json({ message: "Server error" });
  }
};
