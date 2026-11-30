import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .createTable("college_databases")
    .addColumn("id", "uuid", (column) =>
      column.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("college_id", "uuid", (column) =>
      column.notNull().references("colleges.id"),
    )
    .addColumn("cluster_id", "uuid", (column) =>
      column.notNull().references("database_clusters.id"),
    )
    .addColumn("database_name", "text", (column) => column.notNull())
    .addColumn("credentials_secret_ref", "text", (column) => column.notNull())
    .addColumn("schema_version", "text")
    .addColumn("target_schema_version", "text", (column) => column.notNull())
    .addColumn("migration_status", "text", (column) =>
      column.notNull().defaultTo("pending"),
    )
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("provisioning"),
    )
    .addColumn("provisioned_at", "timestamptz")
    .addColumn("last_migrated_at", "timestamptz")
    .addUniqueConstraint("college_databases_cluster_database_name_key", [
      "cluster_id",
      "database_name",
    ])
    .execute();

  await db.schema
    .createIndex("college_databases_college_status_idx")
    .on("college_databases")
    .columns(["college_id", "status"])
    .execute();

  await db.schema
    .createIndex("college_databases_cluster_status_idx")
    .on("college_databases")
    .columns(["cluster_id", "status"])
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema.dropTable("college_databases").execute();
}
