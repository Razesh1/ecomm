import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,          // e.g., smtp.gmail.com
  port: process.env.SMTP_PORT,          // usually 465 for SSL
  secure: true,                         // true for port 465, false for 587
  auth: {
    user: process.env.SMTP_USER,        // your email address
    pass: process.env.SMTP_PASS,        // app password or SMTP password
  },
});

// Optional: verify transporter
transporter.verify((err, success) => {
  if (err) console.error("SMTP connection failed", err);
  else console.log("SMTP connected");
});
