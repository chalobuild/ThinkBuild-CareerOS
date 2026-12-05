import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .createTable("identities")
    .addColumn("id", "uuid", (column) =>
      column.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("active"),
    )
    .addColumn("security_version", "bigint", (column) =>
      column.notNull().defaultTo(1),
    )
    .addColumn("first_name", "text", (column) => column.notNull())
    .addColumn("last_name", "text", (column) => column.notNull())
    .addColumn("avatar_url", "text", (column) => column.notNull())
    .addColumn("last_login_at", "timestamptz")
    .addColumn("deleted_at", "timestamptz")
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema.dropTable("identities").execute();
}
