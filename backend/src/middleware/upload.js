import multer from "multer";
import path from "path";
import { ensureUploadsDir } from "../config/paths.js";

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

const maxFileSizeBytes = Number.parseInt(process.env.UPLOAD_MAX_FILE_SIZE_BYTES || "", 10);
const fileSizeLimit =
  Number.isInteger(maxFileSizeBytes) && maxFileSizeBytes > 0 ? maxFileSizeBytes : 5 * 1024 * 1024;

const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, ensureUploadsDir());
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".bin";
    cb(null, `${Date.now()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const mime = String(file?.mimetype || "").toLowerCase();
  const ext = path.extname(file?.originalname || "").toLowerCase();
  const allowed = allowedMimeTypes.has(mime) && allowedExtensions.has(ext);
  if (!allowed) {
    return cb(new Error("Only JPG, PNG, WEBP, and GIF image uploads are allowed"));
  }
  return cb(null, true);
};

export const upload = multer({
  storage,
  limits: { fileSize: fileSizeLimit, files: 1 },
  fileFilter,
});
