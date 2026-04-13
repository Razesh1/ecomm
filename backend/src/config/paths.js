import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// src/config -> src
export const srcDir = path.resolve(__dirname, "..");
export const uploadsDir = path.join(srcDir, "uploads");

export const ensureUploadsDir = () => {
  fs.mkdirSync(uploadsDir, { recursive: true });
  return uploadsDir;
};

