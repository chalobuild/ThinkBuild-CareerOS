import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .createTable("identity_tenants")
    .addColumn("id", "uuid", (column) =>
      column.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("identity_id", "uuid", (column) =>
      column.notNull().references("identities.id"),
    )
    .addColumn("college_id", "uuid", (column) =>
      column.notNull().references("colleges.id"),
    )
    .addColumn("tenant_user_id", "uuid", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("active"),
    )
    .addColumn("joined_at", "timestamptz")
    .addColumn("suspended_at", "timestamptz")
    .addColumn("membership_version", "bigint", (column) =>
      column.notNull().defaultTo(1),
    )
    .addUniqueConstraint("identity_tenants_identity_college_key", [
      "identity_id",
      "college_id",
    ])
    .addUniqueConstraint("identity_tenants_college_user_key", [
      "college_id",
      "tenant_user_id",
    ])
    .execute();

  await db.schema
    .createIndex("identity_tenants_identity_status_idx")
    .on("identity_tenants")
    .columns(["identity_id", "status"])
    .execute();

  await db.schema
    .createIndex("identity_tenants_college_status_idx")
    .on("identity_tenants")
    .columns(["college_id", "status"])
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema.dropTable("identity_tenants").execute();
}
