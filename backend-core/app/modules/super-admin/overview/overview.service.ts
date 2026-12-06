import { platformDb } from "../../../config/database";
import { getSuperAdminMe } from "../auth/auth.service";

export async function getPlatformOverview(identityId: string) {
  const [operatorMfa, colleges, clusters, databases, jobs, outbox] = await Promise.all([
    getSuperAdminMe(identityId),
    platformDb
      .selectFrom("colleges")
      .select(["id", "name", "college_code", "official_domain", "status", "created_at"])
      .where("deleted_at", "is", null)
      .orderBy("created_at", "desc")
      .execute(),
    platformDb
      .selectFrom("database_clusters")
      .select(["id", "name", "region", "max_tenants", "status"])
      .orderBy("name", "asc")
      .execute(),
    platformDb
      .selectFrom("college_databases")
      .select([
        "id",
        "college_id",
        "cluster_id",
        "database_name",
        "schema_version",
        "target_schema_version",
        "migration_status",
        "status",
      ])
      .execute(),
    platformDb
      .selectFrom("tenant_provisioning_jobs")
      .select(["id", "college_id", "job_type", "status", "error_message", "created_at"])
      .orderBy("created_at", "desc")
      .limit(50)
      .execute(),
    platformDb
      .selectFrom("platform_outbox")
      .select(["id", "event_type", "aggregate_id", "status", "attempts", "available_at", "processed_at"])
      .orderBy("created_at", "desc")
      .limit(50)
      .execute(),
  ]);

  return { operatorMfa, colleges, clusters, databases, jobs, outbox };
}
