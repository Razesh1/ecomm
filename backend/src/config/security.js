import "./loadEnv.js";

const toList = (value) =>
  String(value || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

export const isProduction = process.env.NODE_ENV === "production";

const ensure = (condition, message) => {
  if (!condition) throw new Error(message);
};

const defaultFrontendOrigin = "http://localhost:3000";
export const allowedOrigins = toList(process.env.CORS_ORIGINS || process.env.FRONTEND_URL) || [];
if (!allowedOrigins.length) {
  allowedOrigins.push(defaultFrontendOrigin);
}

const insecureSecrets = new Set([
  "secretkey",
  "qwerty@123",
  "rajesh@123",
  "qwerty123",
  "changeme",
  "password",
  "123456",
]);

const normalizeSameSite = (value) => {
  const v = String(value || "").trim().toLowerCase();
  if (v === "strict") return "Strict";
  if (v === "none") return "None";
  return "Lax";
};

const looksWeakSecret = (value) => {
  const v = String(value || "").trim();
  if (!v) return true;
  if (v.length < 16) return true;
  return insecureSecrets.has(v.toLowerCase());
};

const getSessionSecret = () => {
  const secret = String(
    process.env.GOOGLE_SESSION_SECRET || process.env.SESSION_SECRET || ""
  ).trim();
  ensure(Boolean(secret), "Missing GOOGLE_SESSION_SECRET or SESSION_SECRET");
  return secret;
};

const sameSiteValue = normalizeSameSite(process.env.COOKIE_SAMESITE || "Lax");
const maxAgeMs = Number.parseInt(process.env.REFRESH_COOKIE_MAX_AGE_MS || "", 10);
export const refreshCookieMaxAgeMs =
  Number.isInteger(maxAgeMs) && maxAgeMs > 0 ? maxAgeMs : 7 * 24 * 60 * 60 * 1000;

export const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction || sameSiteValue === "None",
  sameSite: sameSiteValue,
  maxAge: refreshCookieMaxAgeMs,
});

export const getClearRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction || sameSiteValue === "None",
  sameSite: sameSiteValue,
});

export const getSessionOptions = () => ({
  name: process.env.SESSION_COOKIE_NAME || "sid",
  secret: getSessionSecret(),
  resave: false,
  saveUninitialized: false,
  proxy: isProduction,
  cookie: {
    httpOnly: true,
    secure: isProduction || sameSiteValue === "None",
    sameSite: sameSiteValue,
    maxAge: refreshCookieMaxAgeMs,
  },
});

export const getCorsOptions = () => ({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error("Origin not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
});

export const basicSecurityHeaders = (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
};

export const assertRuntimeConfig = () => {
  const requiredAlways = ["PORT", "DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET", "JWT_REFRESH_SECRET"];
  for (const key of requiredAlways) {
    ensure(Boolean(String(process.env[key] || "").trim()), `Missing required env: ${key}`);
  }

  ensure(
    Boolean(String(process.env.GOOGLE_SESSION_SECRET || process.env.SESSION_SECRET || "").trim()),
    "Missing GOOGLE_SESSION_SECRET or SESSION_SECRET"
  );
  ensure(Boolean(String(process.env.ESEWA_SECRET_KEY || "").trim()), "Missing ESEWA_SECRET_KEY");

  if (!isProduction) return;

  ensure(Boolean(String(process.env.GOOGLE_SESSION_SECRET || "").trim()), "Missing GOOGLE_SESSION_SECRET in production");
  ensure(Boolean(String(process.env.GOOGLE_CLIENT_ID || "").trim()), "Missing GOOGLE_CLIENT_ID in production");
  ensure(Boolean(String(process.env.GOOGLE_CLIENT_SECRET || "").trim()), "Missing GOOGLE_CLIENT_SECRET in production");
  ensure(Boolean(String(process.env.SMTP_HOST || "").trim()), "Missing SMTP_HOST in production");
  ensure(Boolean(String(process.env.SMTP_USER || "").trim()), "Missing SMTP_USER in production");
  ensure(Boolean(String(process.env.SMTP_PASS || "").trim()), "Missing SMTP_PASS in production");
  ensure(Boolean(String(process.env.BACKEND_URL || "").trim()), "Missing BACKEND_URL in production");

  ensure(!looksWeakSecret(process.env.JWT_SECRET), "JWT_SECRET is weak in production");
  ensure(!looksWeakSecret(process.env.JWT_REFRESH_SECRET), "JWT_REFRESH_SECRET is weak in production");
  ensure(
    !looksWeakSecret(process.env.GOOGLE_SESSION_SECRET || process.env.SESSION_SECRET),
    "Session secret is weak in production"
  );

  const paymentProductCode = String(process.env.ESEWA_SCD || "").trim().toUpperCase();
  const paymentBaseUrl = String(process.env.ESEWA_BASE_URL || "").trim().toLowerCase();
  const paymentFormUrl = String(process.env.ESEWA_FORM_URL || "").trim().toLowerCase();

  ensure(paymentProductCode && paymentProductCode !== "EPAYTEST", "Production cannot use ESEWA_SCD=EPAYTEST");
  ensure(!paymentBaseUrl.includes("uat."), "Production cannot use UAT eSewa base URL");
  ensure(!paymentFormUrl.includes("rc-epay"), "Production cannot use RC eSewa form URL");

  const hasLocalhostOrigin = allowedOrigins.some((o) => o.includes("localhost") || o.includes("127.0.0.1"));
  ensure(!hasLocalhostOrigin, "Production CORS origins cannot include localhost/127.0.0.1");
};
