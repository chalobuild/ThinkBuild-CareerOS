import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .createTable("database_clusters")
    .addColumn("id", "uuid", (column) =>
      column.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("name", "text", (column) => column.notNull())
    .addColumn("cloud_provider", "text", (column) => column.notNull())
    .addColumn("region", "text", (column) => column.notNull())
    .addColumn("host", "text", (column) => column.notNull())
    .addColumn("port", "integer", (column) => column.notNull().defaultTo(5432))
    .addColumn("max_tenants", "integer", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("active"),
    )
    .addCheckConstraint(
      "database_clusters_port_check",
      sql`port BETWEEN 1 AND 65535`,
    )
    .addCheckConstraint(
      "database_clusters_max_tenants_check",
      sql`max_tenants > 0`,
    )
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema.dropTable("database_clusters").execute();
}
