import bcrypt from "bcryptjs";
import {db} from "./config/db.js";
import "./config/loadEnv.js";
import {
  getPasswordPolicyMessage,
  isStrongPassword,
  privilegedPasswordMinLength,
} from "./utils/passwordPolicy.js";



const createAdmin = async () => {
  try {
    const name = process.env.SUPER_ADMIN_NAME || "Super Admin";
    const email = process.env.SUPER_ADMIN_EMAIL;
    const plainPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (!email || !plainPassword) {
      console.error("Missing SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD in env");
      process.exit(1);
    }

    if (!isStrongPassword(plainPassword, { minLength: privilegedPasswordMinLength })) {
      console.error(
        `SUPER_ADMIN_PASSWORD is too weak. ${getPasswordPolicyMessage({
          minLength: privilegedPasswordMinLength,
        })}`
      );
      process.exit(1);
    }
    // Check if admin already exists
    const [existing] = await db.query(
      "SELECT id FROM users WHERE role='super_admin'"
    );
    if (existing.length) {
      console.log("Admin already exists. Aborting.");
      process.exit(0);
    }
    const hashedPassword = await bcrypt.hash(plainPassword, 12);
    await db.query(
      "INSERT INTO users (name, email, password, role, isVerified, force_password_change) VALUES (?, ?, ?, ?, ?,?)",
      [String(name).trim(), String(email).trim().toLowerCase(), hashedPassword, "super_admin", true, false]
    );
    process.exit(0);

  } catch (err) {
    console.error("Failed to create admin", err);
    process.exit(1);
  }
};

createAdmin();
