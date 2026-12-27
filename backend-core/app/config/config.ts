import { config as loadAppEnv } from "dotenv";
import { resolve } from "node:path";

loadAppEnv({ path: resolve(__dirname, "../.env") });
const APP_ENV = (process.env.APP_ENV || 'local') as "local" | "dev" | "staging" | 'prod';
const NODE_ENV = process.env.NODE_ENV || "development";

const platformDatabaseUrl =
    process.env.PLATFORM_DATABASE_URL || process.env.DATABASE_URL;

if (!platformDatabaseUrl) {
    throw new Error(
        "PLATFORM_DATABASE_URL or DATABASE_URL is required for the platform database"
    );
}
const localPgAdminUrl = process.env.LOCAL_PG_ADMIN_URL;

if(NODE_ENV === "production" && APP_ENV === "local"){
    throw new Error("FATAL: APP_ENV=local cannot run when NODE_ENV=production");
}

if(APP_ENV !== "local" && localPgAdminUrl){
    throw new Error("FATAL: LOCAL_PG_ADMIN_URL must not be set in non-local environments");
}

if(APP_ENV === 'local'){
    if(!localPgAdminUrl){
        throw new Error("LOCAL_PG_ADMIN_URL is required when APP_ENV=local");
    }
    const parsed = new URL(localPgAdminUrl);
    const localHosts = new Set(['localhost', "127.0.0.1", "::1"]);
    if(!localHosts.has(parsed.hostname)) throw new Error(`FATAL: LOCAL_PG_ADMIN_URL host ${parsed.hostname} is not local`);
}




const jwtSecret = process.env.JWT_SECRET || "";
const hmacSecret = process.env.IDENTITY_HMAC_SECRET || "";

if (APP_ENV !== "local") {
    if (!jwtSecret || jwtSecret === "change-me-2026" || jwtSecret.length < 32) {
        throw new Error("FATAL: JWT_SECRET must be set to a strong secret (>= 32 chars) in non-local environments");
    }
    if (!hmacSecret || hmacSecret === "change-me-2026" || hmacSecret.length < 32) {
        throw new Error("FATAL: IDENTITY_HMAC_SECRET must be set to a strong secret (>= 32 chars) in non-local environments");
    }
}

const allowedOriginsRaw = process.env.ALLOWED_ORIGINS || "";
const defaultLocalOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
];
const allowedOrigins = allowedOriginsRaw
    ? allowedOriginsRaw.split(",").map((o) => o.trim()).filter(Boolean)
    : APP_ENV === "local"
      ? defaultLocalOrigins
      : [];

export const config = {
  APP_ENV,
  NODE_ENV,
  PORT: Number(process.env.PORT || 3000),
  PLATFORM_DATABASE_URL: platformDatabaseUrl,
  LOCAL_PG_ADMIN_URL: localPgAdminUrl,
  JWT_SECRET: jwtSecret || "change-me-2026",
  HMAC_SECRET: hmacSecret || "change-me-2026",
  ALLOWED_ORIGINS: allowedOrigins,
  COOKIE_SECURE: APP_ENV !== "local" || NODE_ENV === "production",
  BCRYPT_ROUNDS: 12,
  LOCAL_SECRETS_FILE:
    process.env.LOCAL_SECRETS_FILE ||
    resolve(__dirname, "../../.secrets/tenants.local.json"),
  TARGET_TENANT_SCHEMA_VERSION:
    process.env.TARGET_TENANT_SCHEMA_VERSION || "001",

  DB_POOL_MIN: Number(process.env.DB_POOL_MIN || 0),
  DB_POOL_MAX: Number(process.env.DB_POOL_MAX || 10),
  DB_IDLE_TIMEOUT: Number(process.env.DB_IDLE_TIMEOUT || 30000),
  DB_CONNECTION_TIMEOUT: Number(process.env.DB_CONNECTION_TIMEOUT || 5000),

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
  GOOGLE_REDIRECT_URI:
    process.env.GOOGLE_REDIRECT_URI ||
    `http://localhost:${Number(process.env.PORT || 3000)}/auth/sso/oidc/callback`,

  AI_GATEWAY_URL: process.env.AI_GATEWAY_URL || "http://localhost:8080",
  AI_GATEWAY_API_KEY: process.env.API_KEY || "",
  AI_GATEWAY_TIMEOUT_MS: Number(process.env.AI_GATEWAY_TIMEOUT_MS || 90000),

  LOCAL_UPLOAD_DIR:
    process.env.LOCAL_UPLOAD_DIR || resolve(__dirname, "../../uploads"),
  GCS_BUCKET: process.env.GCS_BUCKET || "",
  GCS_ENDPOINT: process.env.GCS_ENDPOINT || "https://storage.googleapis.com",
  GCS_REGION: process.env.GCS_REGION || "auto",
  GCS_ACCESS_KEY_ID: process.env.GCS_ACCESS_KEY_ID || "",
  GCS_SECRET_ACCESS_KEY: process.env.GCS_SECRET_ACCESS_KEY || "",
};