import multer from "multer";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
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
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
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

const multerUpload = multer({
  storage,
  limits: { fileSize: fileSizeLimit, files: 1 },
  fileFilter,
});

const detectImageType = async (filePath) => {
  const handle = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const bytes = buffer.subarray(0, bytesRead);

    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { mime: "image/jpeg", extensions: new Set([".jpg", ".jpeg"]) };
    }

    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return { mime: "image/png", extensions: new Set([".png"]) };
    }

    const header6 = bytes.subarray(0, 6).toString("ascii");
    if (header6 === "GIF87a" || header6 === "GIF89a") {
      return { mime: "image/gif", extensions: new Set([".gif"]) };
    }

    if (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return { mime: "image/webp", extensions: new Set([".webp"]) };
    }

    return null;
  } finally {
    await handle.close();
  }
};

const removeUploadedFile = async (file) => {
  if (!file?.path) return;
  try {
    await fs.unlink(file.path);
  } catch {
    // The upload is already being rejected; missing cleanup should not mask the validation error.
  }
};

const validateUploadedImageContent = async (file) => {
  if (!file) return;

  const detected = await detectImageType(file.path);
  const ext = path.extname(file.originalname || file.filename || "").toLowerCase();
  const claimedMime = String(file.mimetype || "").toLowerCase();

  if (
    !detected ||
    !allowedMimeTypes.has(detected.mime) ||
    !detected.extensions.has(ext) ||
    claimedMime !== detected.mime
  ) {
    await removeUploadedFile(file);
    const error = new Error("Uploaded file content does not match an allowed image type");
    error.status = 400;
    throw error;
  }
};

export const upload = {
  single(fieldName) {
    const handler = multerUpload.single(fieldName);

    return (req, res, next) => {
      handler(req, res, async (error) => {
        if (error) {
          return res.status(400).json({ message: error.message || "Invalid upload" });
        }

        try {
          await validateUploadedImageContent(req.file);
          return next();
        } catch (validationError) {
          return res.status(validationError.status || 400).json({
            message: validationError.message || "Invalid upload",
          });
        }
      });
    };
  },
};
