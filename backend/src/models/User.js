// src/models/User.js
// This is just a reference for fields; actual queries still use db.query
export const UserFields = {
  id: "INT AUTO_INCREMENT PRIMARY KEY",
  name: "VARCHAR(255)",
  email: "VARCHAR(255) UNIQUE",
  password: "VARCHAR(255) NULL",
  role: "VARCHAR(50) DEFAULT 'customer'",
  provider: "ENUM('local','google') DEFAULT 'local'",
  providerId: "VARCHAR(255) NULL",
};
