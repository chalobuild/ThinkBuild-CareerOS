import { promises as fs } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FileMigrationProvider, Migrator } from "kysely/migration";

import { platformDb } from "../config/database";

async function main(): Promise<void> {
  const migrator = new Migrator({
    db: platformDb,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: path.resolve(__dirname, "migrations"),
      import: (filePath) => import(pathToFileURL(filePath).href),
    }),
  });

  try {
    const { error, results } = await migrator.migrateToLatest();

    for (const result of results ?? []) {
      if (result.status === "Success") {
        console.info(`Applied migration: ${result.migrationName}`);
      } else if (result.status === "Error") {
        console.error(`Failed migration: ${result.migrationName}`);
      }
    }

    if (error) {
      throw error;
    }

    if (!results?.length) {
      console.info("Platform database is already up to date.");
    }
  } finally {
    await platformDb.destroy();
  }
}

main().catch((error: unknown) => {
  console.error("Platform database migration failed:", error);
  process.exitCode = 1;
});
