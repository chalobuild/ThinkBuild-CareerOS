import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Pool } from "pg";
import { FileMigrationProvider, Migrator } from "kysely/migration";
import { config } from "../config/config";
import { createTenantDatabaseConnection } from "../config/database";

export interface ProvisionTarget {
  host: string;
  port: number;
  databaseName: string;
  dbRole: string;
  secretRef: string;
}

async function saveLocalSecret(
  secretRef: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const filePath = config.LOCAL_SECRETS_FILE;
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  let store: Record<string, unknown> = {};
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    store = JSON.parse(raw);
  } catch {
    // File does not exist yet
  }

  store[secretRef] = payload;
  await fs.writeFile(filePath, JSON.stringify(store, null, 2), "utf-8");
}

export async function provisionLocalPostgresDatabase(
  target: ProvisionTarget,
): Promise<void> {
  if (config.APP_ENV !== "local" || !config.LOCAL_PG_ADMIN_URL) {
    throw new Error("Local provisioner can only run when APP_ENV=local");
  }

  const adminPool = new Pool({ connectionString: config.LOCAL_PG_ADMIN_URL });
  const client = await adminPool.connect();
  const password = crypto.randomBytes(24).toString("base64url");

  try {
    const safeRole = client.escapeIdentifier(target.dbRole);
    const safeDb = client.escapeIdentifier(target.databaseName);
    const safePass = client.escapeLiteral(password);

    // 1. Idempotent role creation
    const roleExists = await client.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [target.dbRole],
    );
    if (roleExists.rowCount === 0) {
      await client.query(
        `CREATE ROLE ${safeRole} WITH LOGIN PASSWORD ${safePass} CONNECTION LIMIT 20`,
      );
    } else {
      await client.query(`ALTER ROLE ${safeRole} WITH PASSWORD ${safePass}`);
    }

    // 2. Idempotent database creation
    const dbExists = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [target.databaseName],
    );
    if (dbExists.rowCount === 0) {
      await client.query(`CREATE DATABASE ${safeDb} OWNER ${safeRole}`);
    }

    // 3. Isolate from PUBLIC
    await client.query(`REVOKE ALL ON DATABASE ${safeDb} FROM PUBLIC`);
  } finally {
    client.release();
    await adminPool.end();
  }

  // 4. Build tenant DSN & save in local secret store
  const tenantDsn = `postgres://${encodeURIComponent(target.dbRole)}:${encodeURIComponent(password)}@${target.host}:${target.port}/${target.databaseName}`;

  await saveLocalSecret(target.secretRef, {
    host: target.host,
    port: target.port,
    database: target.databaseName,
    user: target.dbRole,
    password,
    dsn: tenantDsn,
  });

  // 5. Run tenant schema migrations using Kysely
  const tenantDb = createTenantDatabaseConnection(tenantDsn);
  try {
    const migrator = new Migrator({
      db: tenantDb,
      provider: new FileMigrationProvider({
        fs,
        path,
        migrationFolder: path.resolve(__dirname, "../database/tenantMigrations"),
        import: (filePath) => import(pathToFileURL(filePath).href),
      }),
    });

    const { error } = await migrator.migrateToLatest();
    if (error) {
      throw error;
    }
  } finally {
    await tenantDb.destroy();
  }
}