import { z } from "zod";
import { platformDb } from "../../../config/database";

export const createClusterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  cloudProvider: z.string().trim().min(2).default("gcp"),
  region: z.string().trim().min(2).default("ap-south-1"),
  host: z.string().trim().min(2),
  port: z.number().int().min(1).max(65535).default(5432),
  maxTenants: z.number().int().min(1).max(1000).default(10),
});

export async function listDatabaseClusters() {
  const [clusters, counts] = await Promise.all([
    platformDb
      .selectFrom("database_clusters")
      .select(["id", "name", "cloud_provider", "region", "port", "max_tenants", "status", "created_at"])
      .orderBy("name", "asc")
      .execute(),
    platformDb
      .selectFrom("college_databases")
      .select((eb) => ["cluster_id", eb.fn.countAll<string>().as("used_tenants")])
      .groupBy("cluster_id")
      .execute(),
  ]);

  const countMap = new Map(counts.map((c) => [c.cluster_id, Number(c.used_tenants)]));

  return clusters.map((cluster) => ({
    ...cluster,
    used_tenants: countMap.get(cluster.id) ?? 0,
  }));
}

export async function createDatabaseCluster(rawInput: z.input<typeof createClusterSchema>) {
  const input = createClusterSchema.parse(rawInput);

  return platformDb
    .insertInto("database_clusters")
    .values({
      name: input.name,
      cloud_provider: input.cloudProvider,
      region: input.region,
      host: input.host,
      port: input.port,
      max_tenants: input.maxTenants,
      status: "active",
    })
    .returning(["id", "name", "cloud_provider", "region", "port", "max_tenants", "status"])
    .executeTakeFirstOrThrow();
}

export async function updateClusterStatus(
  clusterId: string,
  status: "active" | "degraded" | "maintenance"
) {
  const updated = await platformDb
    .updateTable("database_clusters")
    .set({ status, updated_at: new Date() })
    .where("id", "=", clusterId)
    .returning(["id", "name", "status", "updated_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Cluster '${clusterId}' not found`);
  return updated;
}
