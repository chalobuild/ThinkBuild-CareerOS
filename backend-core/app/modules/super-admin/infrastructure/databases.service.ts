import { platformDb } from "../../../config/database";

export async function listTenantDatabases() {
  return platformDb
    .selectFrom("college_databases as cd")
    .innerJoin("colleges as c", "c.id", "cd.college_id")
    .innerJoin("database_clusters as dc", "dc.id", "cd.cluster_id")
    .select([
      "cd.id",
      "cd.college_id",
      "c.name as college_name",
      "c.college_code",
      "cd.database_name",
      "dc.name as cluster_name",
      "cd.schema_version",
      "cd.target_schema_version",
      "cd.migration_status",
      "cd.status",
      "cd.provisioned_at",
      "cd.last_migrated_at",
    ])
    .orderBy("cd.created_at", "desc")
    .execute();
}

export async function triggerTenantMigration(collegeId: string) {
  const dbRow = await platformDb
    .selectFrom("college_databases")
    .select(["id", "college_id", "target_schema_version"])
    .where("college_id", "=", collegeId)
    .executeTakeFirst();

  if (!dbRow) throw new Error(`Database record for college '${collegeId}' not found`);

  return platformDb.transaction().execute(async (tx) => {
    const updatedDb = await tx
      .updateTable("college_databases")
      .set({ migration_status: "pending", updated_at: new Date() })
      .where("id", "=", dbRow.id)
      .returning(["id", "college_id", "migration_status", "target_schema_version"])
      .executeTakeFirstOrThrow();

    const job = await tx
      .insertInto("tenant_provisioning_jobs")
      .values({
        college_id: collegeId,
        job_type: "schema_migration",
        idempotency_key: `migrate:${collegeId}:${dbRow.target_schema_version}:${Date.now()}`,
        status: "queued",
        payload: JSON.stringify({ targetSchemaVersion: dbRow.target_schema_version }),
      })
      .returning(["id", "job_type", "status", "created_at"])
      .executeTakeFirstOrThrow();

    return { database: updatedDb, job };
  });
}
