import dotenv from "dotenv";
import fs from "fs";
import path from "path";

// Loads env from either:
// - backend/.env  (preferred)
// - backend/src/.env (your current repo layout)
const candidates = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "src", ".env"),
];

const envPath = candidates.find((p) => fs.existsSync(p));
dotenv.config(envPath ? { path: envPath } : undefined);

