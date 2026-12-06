import crypto from "crypto";
import { config } from "../config/config";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function computeEmailHmac(email: string): string {
  return crypto
    .createHmac("sha256", config.HMAC_SECRET)
    .update(normalizeEmail(email))
    .digest("hex");
}