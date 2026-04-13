import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";
import passport from "passport";
import rateLimit from "express-rate-limit";
import "./config/loadEnv.js";
import googleAuthRoutes from "./routes/googleAuthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import cartRoutes from "./routes/cartRoutes.js"
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import AdminRoutes from "./routes/AdminRoutes.js"
import "./config/passport.js";
import { ensureUploadsDir, uploadsDir } from "./config/paths.js";
import {
  assertRuntimeConfig,
  basicSecurityHeaders,
  getCorsOptions,
  getSessionOptions,
} from "./config/security.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
ensureUploadsDir();
assertRuntimeConfig();

app.use(basicSecurityHeaders);

app.use(cors(getCorsOptions()));

const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number.parseInt(process.env.API_RATE_LIMIT_MAX || "600", 10),
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", globalApiLimiter);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Express session (required by Passport)
app.use(session(getSessionOptions()));

app.use(passport.initialize());
app.use(passport.session());

// Google OAuth routes
app.use("/api/auth", googleAuthRoutes);

// Other routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", AdminRoutes);


// Serve uploads
app.use("/uploads", express.static(uploadsDir));


app.listen(process.env.PORT,() =>
  console.log(`Server running on port ${process.env.PORT}`)
);
