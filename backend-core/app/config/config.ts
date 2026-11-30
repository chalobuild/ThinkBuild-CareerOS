import { config as loadAppEnv } from "dotenv";
import { resolve } from "node:path";

loadAppEnv({ path: resolve(__dirname, "../.env") });

const platformDatabaseUrl =
    process.env.PLATFORM_DATABASE_URL || process.env.DATABASE_URL;

if (!platformDatabaseUrl) {
    throw new Error(
        "PLATFORM_DATABASE_URL or DATABASE_URL is required for the platform database"
    );
}

export const config = {
    NODE_ENV: process.env.NODE_ENV || "dev",
    PORT: Number(process.env.PORT || 3000),

    PLATFORM_DATABASE_URL: platformDatabaseUrl,

    DB_POOL_MIN: Number(process.env.DB_POOL_MIN || 0),

    DB_POOL_MAX: Number(process.env.DB_POOL_MAX || 10),

    DB_IDLE_TIMEOUT: Number(
        process.env.DB_IDLE_TIMEOUT || 30000
    ),

    DB_CONNECTION_TIMEOUT: Number(
        process.env.DB_CONNECTION_TIMEOUT || 5000
    ),
}