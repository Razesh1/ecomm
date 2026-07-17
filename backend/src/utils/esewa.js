import crypto from "crypto";

const trimTrailingSlash = (value) => String(value || "").replace(/\/+$/, "");

export const getEsewaProductCode = () =>
  String(process.env.ESEWA_SCD || process.env.ESEWA_PRODUCT_CODE || "EPAYTEST").trim();

export const getEsewaSecretKey = () => {
  const secret = String(process.env.ESEWA_SECRET_KEY || "").trim();
  if (!secret) {
    throw new Error("Missing ESEWA_SECRET_KEY");
  }
  return secret;
};

export const getEsewaFormUrl = () =>
  String(process.env.ESEWA_FORM_URL || "https://rc-epay.esewa.com.np/api/epay/main/v2/form").trim();

export const getEsewaStatusUrl = () => {
  const explicit = String(process.env.ESEWA_STATUS_URL || "").trim();
  if (explicit) return explicit;
  const base = trimTrailingSlash(process.env.ESEWA_BASE_URL || "https://uat.esewa.com.np");
  return `${base}/api/epay/transaction/status`;
};

export const getBackendBaseUrl = () =>
  trimTrailingSlash(process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`);

export const getFrontendBaseUrl = () =>
  trimTrailingSlash(process.env.FRONTEND_URL || "http://localhost:3000");

export const parseAmount = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n.toFixed(2);
};

export const createEsewaTransactionUuid = (orderId) => {
  const id = Number.parseInt(orderId, 10);
  const safeId = Number.isInteger(id) && id > 0 ? id : Date.now();
  const random = Math.random().toString(36).slice(2, 8);
  return `order-${safeId}-${Date.now()}-${random}`;
};

export const signEsewaMessage = (message) =>
  crypto.createHmac("sha256", getEsewaSecretKey()).update(String(message || "")).digest("base64");

export const buildEsewaForm = ({ totalAmount, transactionUuid, successUrl, failureUrl }) => {
  const amount = parseAmount(totalAmount);
  if (!amount) throw new Error("Invalid eSewa amount");

  const txUuid = String(transactionUuid || "").trim();
  if (!txUuid) throw new Error("Missing eSewa transaction UUID");

  const productCode = getEsewaProductCode();
  const signedFieldNames = "total_amount,transaction_uuid,product_code";
  const message = `total_amount=${amount},transaction_uuid=${txUuid},product_code=${productCode}`;
  const signature = signEsewaMessage(message);

  return {
    url: getEsewaFormUrl(),
    method: "POST",
    fields: {
      amount,
      tax_amount: "0",
      total_amount: amount,
      transaction_uuid: txUuid,
      product_code: productCode,
      product_service_charge: "0",
      product_delivery_charge: "0",
      success_url: successUrl || `${getBackendBaseUrl()}/api/payments/esewa/success`,
      failure_url: failureUrl || `${getBackendBaseUrl()}/api/payments/esewa/failure`,
      signed_field_names: signedFieldNames,
      signature,
    },
  };
};

export const decodeEsewaData = (raw) => {
  if (!raw) return null;
  const input = String(raw).trim();
  if (!input) return null;

  const withPlus = input.replace(/\s/g, "+");
  const candidates = [withPlus];
  try {
    candidates.push(decodeURIComponent(withPlus));
  } catch {
    // ignore malformed URI encoding
  }
  for (const c of candidates) {
    try {
      const normalized = c.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized + "=".repeat((4 - (normalized.length % 4 || 4)) % 4);
      const decoded = Buffer.from(padded, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // continue
    }
  }
  return null;
};

export const verifyEsewaResponseSignature = (payload) => {
  if (!payload || typeof payload !== "object") return false;
  const signature = String(payload.signature || "").trim();
  const signedFieldNames = String(payload.signed_field_names || "").trim();
  if (!signature || !signedFieldNames) return false;

  const fieldNames = signedFieldNames
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  if (!fieldNames.length) return false;

  const message = fieldNames.map((f) => `${f}=${payload[f] ?? ""}`).join(",");
  const expected = signEsewaMessage(message);

  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return signature === expected;
  }
};

export const fetchEsewaStatus = async ({ transactionUuid, totalAmount }) => {
  const txUuid = String(transactionUuid || "").trim();
  const amount = parseAmount(totalAmount);
  if (!txUuid || !amount) return null;

  const url = new URL(getEsewaStatusUrl());
  url.searchParams.set("product_code", getEsewaProductCode());
  url.searchParams.set("total_amount", amount);
  url.searchParams.set("transaction_uuid", txUuid);

  if (typeof fetch !== "function") return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
};
