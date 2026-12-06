import { z } from "zod";
import { platformDb } from "../../../config/database";

export const updateCollegeStatusSchema = z.object({
  status: z.enum(["active", "suspended", "archived"]),
});

export async function listColleges(filters?: { search?: string; status?: string }) {
  let query = platformDb
    .selectFrom("colleges as c")
    .leftJoin("college_databases as cd", "cd.college_id", "c.id")
    .leftJoin("database_clusters as dc", "dc.id", "cd.cluster_id")
    .select([
      "c.id",
      "c.name",
      "c.college_code",
      "c.official_domain",
      "c.status",
      "c.created_at",
      "cd.database_name",
      "cd.schema_version",
      "cd.target_schema_version",
      "cd.migration_status",
      "dc.name as cluster_name",
    ])
    .where("c.deleted_at", "is", null)
    .orderBy("c.created_at", "desc");

  if (filters?.status && filters.status !== "all") {
    query = query.where("c.status", "=", filters.status);
  }

  const rows = await query.execute();
  const q = filters?.search?.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      r.college_code.toLowerCase().includes(q) ||
      r.official_domain.toLowerCase().includes(q)
  );
}

export async function getCollegeDetails(collegeId: string) {
  const college = await platformDb
    .selectFrom("colleges as c")
    .leftJoin("college_databases as cd", "cd.college_id", "c.id")
    .leftJoin("database_clusters as dc", "dc.id", "cd.cluster_id")
    .select([
      "c.id",
      "c.name",
      "c.college_code",
      "c.official_domain",
      "c.status",
      "c.created_at",
      "cd.database_name",
      "cd.schema_version",
      "cd.target_schema_version",
      "cd.migration_status",
      "dc.name as cluster_name",
      "dc.region as cluster_region",
    ])
    .where("c.id", "=", collegeId)
    .where("c.deleted_at", "is", null)
    .executeTakeFirst();

  if (!college) throw new Error(`College '${collegeId}' not found`);
  return college;
}

export async function updateCollegeStatus(
  collegeId: string,
  rawInput: z.input<typeof updateCollegeStatusSchema>
) {
  const { status } = updateCollegeStatusSchema.parse(rawInput);

  const updated = await platformDb
    .updateTable("colleges")
    .set({ status, updated_at: new Date() })
    .where("id", "=", collegeId)
    .where("deleted_at", "is", null)
    .returning(["id", "name", "college_code", "status", "updated_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`College '${collegeId}' not found`);
  return updated;
}
