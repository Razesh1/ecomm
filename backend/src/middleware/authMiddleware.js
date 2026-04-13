import jwt from "jsonwebtoken";
import { db } from "../config/db.js";

const toBool = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const v = String(value ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
};

const canBypassForcePasswordChange = (req) => {
  const route = `${req.baseUrl || ""}${req.path || ""}`.replace(/\/+$/, "");
  const allow = new Set([
    "/api/admin/change-password",
    "/api/auth/me",
    "/api/auth/logout",
    "/api/auth/refresh",
  ]);
  return allow.has(route);
};

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await db.query(
      "SELECT id, name, email, role,force_password_change FROM users WHERE id = ?",
      [decoded.id]
    );

    if (!rows.length) {
      return res.status(401).json({ message: "User no longer exists"});
    }

    const user = rows[0];
    const mustChangePassword = toBool(user.force_password_change);

    req.user = {
      ...user,
      force_password_change: mustChangePassword,
    };

    if (mustChangePassword && !canBypassForcePasswordChange(req)) {
      return res.status(403).json({
        message: "You must update your password before accessing this resource.",
        force_password_change: true,
      });
    }

    next();

    
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired" });
    }
    return res.status(401).json({ message: "Invalid token" });
  }
};


export const adminOnly = (req, res, next) => {
  if (!["admin", "super_admin"].includes(req.user.role)) {
    return res.status(403).json({
      message: "Admin access required",
    });
  }
  next();
};


export const superAdminOnly = (req, res, next) => {
  if (req.user.role !== "super_admin") {
    return res.status(403).json({
      message: "Super admin access required",
    });
  }
  next();
};


export const getMe = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, email, role, force_password_change FROM users WHERE id = ?",
      [req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch user" });
  }
};

