import crypto from "node:crypto";
import type { Kysely } from "kysely";
import { z } from "zod";
import type { PlatformDatabase } from "../../database";
import { config } from "../../config/config";

const onboardCollegeSchema = z.object({
  college_code: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(255),
  slug: z.string().trim().min(1).max(255),
  official_domain: z.string().trim().min(1).max(255),
  metadata: z.record(z.string(), z.unknown()).optional(),
  cluster_id: z.uuid().optional(),
  requested_by: z.uuid().optional(),
});

export type OnboardCollegeInput = z.infer<typeof onboardCollegeSchema>;

export class ProvisionConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProvisionConflictError";
  }
}

export class NoAvailableClusterError extends Error {
  constructor() {
    super("No active database cluster with available tenant capacity");
    this.name = "NoAvailableClusterError";
  }
}

function generateTenantSlugId(): string {
  return crypto.randomBytes(8).toString("hex");
}

export function createProvisionCollegeDbService(db: Kysely<PlatformDatabase>) {
  return {
    async onboardCollege(input: OnboardCollegeInput) {
      const data = onboardCollegeSchema.parse(input);

      return db.transaction().execute(async (tx) => {
        // 1. Create the college in 'provisioning' status
        const college = await tx
          .insertInto("colleges")
          .values({
            college_code: data.college_code,
            name: data.name,
            slug: data.slug,
            official_domain: data.official_domain,
            status: "provisioning",
            ...(data.metadata === undefined
              ? {}
              : { metadata: JSON.stringify(data.metadata) }),
          })
          .returningAll()
          .executeTakeFirstOrThrow();

        // 2. Pick an active cluster with capacity
        let clusterQuery = tx
          .selectFrom("database_clusters")
          .selectAll()
          .where("status", "=", "active");

        if (data.cluster_id) {
          clusterQuery = clusterQuery.where("id", "=", data.cluster_id);
        } else if (config.APP_ENV === "local") {
          clusterQuery = clusterQuery.where("cloud_provider", "=", "local");
        }

        const clusters = await clusterQuery.execute();
        let chosenCluster = null;

        for (const c of clusters) {
          const countRow = await tx
            .selectFrom("college_databases")
            .select((eb) => eb.fn.countAll<number>().as("total"))
            .where("cluster_id", "=", c.id)
            .where("status", "in", ["provisioning", "ready"])
            .executeTakeFirstOrThrow();

          if (Number(countRow.total) < c.max_tenants) {
            chosenCluster = c;
            break;
          }
        }

        if (!chosenCluster) {
          throw new NoAvailableClusterError();
        }

        // 3. Reserve college_databases row
        const tenantKey = generateTenantSlugId();
        const databaseName = `t_${tenantKey}`;
        const dbRole = `r_${tenantKey}`;
        const secretRef = `tenant-${tenantKey}-db`;
        const idempotencyKey = `provision:${college.id}:${tenantKey}`;

        const collegeDb = await tx
          .insertInto("college_databases")
          .values({
            college_id: college.id,
            cluster_id: chosenCluster.id,
            database_name: databaseName,
            credentials_secret_ref: secretRef,
            target_schema_version: config.TARGET_TENANT_SCHEMA_VERSION,
            migration_status: "pending",
            status: "provisioning",
          })
          .returningAll()
          .executeTakeFirstOrThrow();

        // 4. Queue provisioning job
        const job = await tx
          .insertInto("tenant_provisioning_jobs")
          .values({
            college_id: college.id,
            job_type: "provision_database",
            idempotency_key: idempotencyKey,
            status: "requested",
            attempts: 0,
            payload: JSON.stringify({
              collegeDatabaseId: collegeDb.id,
              clusterId: chosenCluster.id,
              databaseName,
              dbRole,
              secretRef,
              requestedBy: data.requested_by ?? null,
            }),
          })
          .returningAll()
          .executeTakeFirstOrThrow();

        // 5. Outbox event
        await tx
          .insertInto("platform_outbox")
          .values({
            event_type: "college.onboard.requested",
            aggregate_id: college.id,
            idempotency_key: idempotencyKey,
            payload: JSON.stringify({
              collegeId: college.id,
              collegeDatabaseId: collegeDb.id,
              jobId: job.id,
            }),
            status: "pending",
          })
          .execute();

        return {
          college,
          college_database: collegeDb,
          job: {
            id: job.id,
            status: job.status,
          },
        };
      });
    },
  };
}