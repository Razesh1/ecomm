import { db } from "../config/db.js";
import bcrypt from "bcryptjs";
import {
  basePasswordMinLength,
  getPasswordPolicyMessage,
  isStrongPassword,
  privilegedPasswordMinLength,
  requiresPrivilegedPasswordPolicy,
} from "../utils/passwordPolicy.js";

const normalizeRole = (role) => {
  if (role == null) return null;
  const v = String(role).trim().toLowerCase();
  if (v === "user") return "customer";
  if (v === "customer" || v === "admin" || v === "super_admin") return v;
  return null;
};

const parseBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const v = String(value ?? "").trim().toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return null;
};

// ------------------------
// Get all users
// ------------------------
export const getAllUsers = async (req, res) => {
  try {
    const [users] = await db.query(
      "SELECT id, name, email, role, isVerified, created_at FROM users"
    );
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch users" });
  }
};

// ------------------------
// Create a new admin (super-admin only route)
// ------------------------
export const createAdminUser = async (req, res) => {
  try {
    let { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    name = String(name).trim();
    email = String(email).trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format." });
    }

    if (!isStrongPassword(password, { minLength: privilegedPasswordMinLength })) {
      return res.status(400).json({
        message: `Temporary ${getPasswordPolicyMessage({
          minLength: privilegedPasswordMinLength,
        }).toLowerCase()}`,
      });
    }

    const [existing] = await db.query("SELECT id FROM users WHERE email = ?", [email]);
    if (existing.length) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await db.query(
      "INSERT INTO users (name, email, password, role, provider, isVerified, force_password_change) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [name, email, hashedPassword, "admin", "local", 1, 1]
    );

    res.status(201).json({ message: "Admin created successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create admin" });
  }
};

// ------------------------
// Update a user (admin edits)
// ------------------------
export const updateUser = async (req, res) => {
  try {
    const requestedId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(requestedId)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const requesterRole = req.user?.role;
    const requesterId = req.user?.id;

    const { name, email, role, isVerified } = req.body;

    const [targetRows] = await db.query("SELECT id, role FROM users WHERE id=?", [
      requestedId,
    ]);
    if (!targetRows.length) {
      return res.status(404).json({ message: "User not found" });
    }

    const target = targetRows[0];
    
    
    // Only super admins can modify admin/super-admin accounts
    if (
      requesterRole !== "super_admin" &&
      (target.role === "admin" || target.role === "super_admin")
    ) {
      return res.status(403).json({ message: "Super admin access required" });
    }

    // Prevent privilege escalation / self-demotion
    if (requestedId === requesterId && role != null) {
      return res.status(400).json({ message: "You cannot change your own role" });
    }

    const updates = [];
    const params = [];

    if (name != null) {
      const normalizedName = String(name).trim();
      if (!normalizedName) {
        return res.status(400).json({ message: "Name cannot be empty" });
      }
      updates.push("name=?");
      params.push(normalizedName);
    }

    if (email != null) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({ message: "Invalid email format." });
      }
      updates.push("email=?");
      params.push(normalizedEmail);
    }

    if (role != null) {
      if (requesterRole !== "super_admin") {
        return res.status(403).json({ message: "Super admin access required" });
      }
      const normalizedRole = normalizeRole(role);
      if (!normalizedRole) {
        return res.status(400).json({ message: "Invalid role" });
      }
      updates.push("role=?");
      params.push(normalizedRole);
    }

    if (isVerified != null) {
      if (requesterRole !== "super_admin") {
        return res.status(403).json({ message: "Super admin access required" });
      }
      const parsed = parseBoolean(isVerified);
      if (parsed == null) {
        return res.status(400).json({ message: "Invalid isVerified value" });
      }
      updates.push("isVerified=?");
      params.push(parsed ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: "No valid fields to update" });
    }

    params.push(requestedId);
    await db.query(`UPDATE users SET ${updates.join(", ")} WHERE id=?`, params);

    res.json({ message: "User updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update user" });
  }
};

// ------------------------
// Delete a user (super admin only)
// ------------------------
export const deleteUser = async (req, res) => {
  try {
    if (req.user?.role !== "super_admin") {
      return res.status(403).json({ message: "Super admin access required" });
    }

    const requestedId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(requestedId)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    if (requestedId === req.user.id) {
      return res.status(400).json({ message: "You cannot delete your own account" });
    }

    const [targetRows] = await db.query("SELECT id, role FROM users WHERE id=?", [
      requestedId,
    ]);
    if (!targetRows.length) {
      return res.status(404).json({ message: "User not found" });
    }

    if (targetRows[0].role === "super_admin") {
      return res.status(403).json({ message: "You cannot delete a super admin" });
    }

    await db.query("DELETE FROM users WHERE id=?", [requestedId]);

    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete user" });
  }
};

// ------------------------
// Change Password Controller (for forced password change)
// ------------------------
export const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Current password and new password are required" });
    }

    const minLength = requiresPrivilegedPasswordPolicy(req.user?.role)
      ? privilegedPasswordMinLength
      : basePasswordMinLength;

    if (!isStrongPassword(newPassword, { minLength })) {
      return res.status(400).json({
        message: `New ${getPasswordPolicyMessage({ minLength }).toLowerCase()}`,
      });
    }

    const [rows] = await db.query("SELECT password FROM users WHERE id = ?", [userId]);
    if (!rows.length) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    const hashed = await bcrypt.hash(newPassword, 12);

    await db.query(
      "UPDATE users SET password = ?, force_password_change = FALSE WHERE id = ?",
      [hashed, userId]
    );

    // Revoke refresh tokens after password change (forces re-login on other devices)
    await db.query("DELETE FROM refresh_tokens WHERE user_id=?", [userId]);

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update password" });
  }
};
