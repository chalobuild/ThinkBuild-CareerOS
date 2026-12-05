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
        throw new Error("LOCAL_PG_ADMN_URL is required when APP_ENV=local");
    }
    const parsed = new URL(localPgAdminUrl);
    const localHosts = new Set(['localhost', "127.0.0.1", "::1"]);
    if(!localHosts.has(parsed.hostname)) throw new Error(`FATAL: LOCAL_PG_ADMIN_URL host ${parsed.hostname} is not local`);
}




export const config = {
  APP_ENV,
  NODE_ENV,
  PORT: Number(process.env.PORT || 3000),
  PLATFORM_DATABASE_URL: platformDatabaseUrl,
  LOCAL_PG_ADMIN_URL: localPgAdminUrl,
  LOCAL_SECRETS_FILE:
    process.env.LOCAL_SECRETS_FILE ||
    resolve(__dirname, "../../.secrets/tenants.local.json"),
  TARGET_TENANT_SCHEMA_VERSION:
    process.env.TARGET_TENANT_SCHEMA_VERSION || "001",

  DB_POOL_MIN: Number(process.env.DB_POOL_MIN || 0),
  DB_POOL_MAX: Number(process.env.DB_POOL_MAX || 10),
  DB_IDLE_TIMEOUT: Number(process.env.DB_IDLE_TIMEOUT || 30000),
  DB_CONNECTION_TIMEOUT: Number(process.env.DB_CONNECTION_TIMEOUT || 5000),
};