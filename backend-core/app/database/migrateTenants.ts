import { promises as fs } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FileMigrationProvider, Migrator } from "kysely/migration";
import { platformDb } from "../config/database";
import { getTenantDb } from "./tenantDb.helper";

async function main(): Promise<void> {
  const colleges = await platformDb
    .selectFrom("colleges as c")
    .innerJoin("college_databases as cd", "cd.college_id", "c.id")
    .select(["c.id", "c.name", "c.college_code"])
    .where("cd.status", "=", "ready")
    .where("c.deleted_at", "is", null)
    .execute();

  if (colleges.length === 0) {
    console.info("No ready college databases found.");
    return;
  }

  for (const college of colleges) {
    console.info(`Migrating tenant DB for ${college.name} (${college.college_code})...`);
    const tenantDb = await getTenantDb(college.id);
    const migrator = new Migrator({
      db: tenantDb,
      provider: new FileMigrationProvider({
        fs,
        path,
        migrationFolder: path.resolve(__dirname, "tenantMigrations"),
        import: (filePath) => import(pathToFileURL(filePath).href),
      }),
    });

    const { error, results } = await migrator.migrateToLatest();
    for (const result of results ?? []) {
      if (result.status === "Success") {
        console.info(`  Applied: ${result.migrationName}`);
      } else if (result.status === "Error") {
        console.error(`  Failed: ${result.migrationName}`);
      }
    }
    if (error) throw error;
    if (!results?.length) {
      console.info("  Already up to date.");
    }
    await tenantDb.destroy();
  }
}

main()
  .catch((err) => {
    console.error("Tenant migration failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await platformDb.destroy();
  });
