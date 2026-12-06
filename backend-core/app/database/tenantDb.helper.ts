import { promises as fs } from "node:fs";
import type { Kysely } from "kysely";
import { TenantDatabase } from "./tenant";
import { createTenantDatabaseConnection, platformDb } from "../config/database";
import { config } from "../config/config";

const tenantPools = new Map<string, Kysely<TenantDatabase>>();

export async function getTenantDb(collegeId: string): Promise<Kysely<TenantDatabase>> {
  const cached = tenantPools.get(collegeId);
  if (cached) return cached;

  const collegeDbMeta = await platformDb
    .selectFrom("college_databases")
    .select(["credentials_secret_ref", "status"])
    .where("college_id", "=", collegeId)
    .where("status", "=", "ready")
    .executeTakeFirst();

  if (!collegeDbMeta) {
    throw new Error(`College database for '${collegeId}' is not ready`);
  }

  if (config.APP_ENV !== "local") {
    throw new Error(`Tenant secret resolution not configured for APP_ENV=${config.APP_ENV}`);
  }

  const rawSecrets = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
  const dsn = (JSON.parse(rawSecrets) as Record<string, { dsn?: string }>)[
    collegeDbMeta.credentials_secret_ref
  ]?.dsn;
  if (!dsn) throw new Error(`Tenant DSN not found for '${collegeId}'`);

  const db = createTenantDatabaseConnection(dsn);
  tenantPools.set(collegeId, db);
  return db;
}