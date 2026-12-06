import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .alterTable("colleges")
    .addColumn("official_domain", "text", (column) =>
      column.notNull().defaultTo(""),
    )
    .execute();

  await db.schema
    .createTable("tenant_provisioning_jobs")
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
    .addColumn("job_type", "text", (column) => column.notNull())
    .addColumn("idempotency_key", "text", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("requested"),
    )
    .addColumn("attempts", "integer", (column) =>
      column.notNull().defaultTo(0),
    )
    .addColumn("scheduled_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("lease_expires_at", "timestamptz")
    .addColumn("error_message", "text")
    .addColumn("payload", "jsonb", (column) =>
      column.notNull().defaultTo(sql`'{}'::jsonb`),
    )
    .addUniqueConstraint("tenant_provisioning_jobs_idempotency_key_key", [
      "idempotency_key",
    ])
    .execute();

  await db.schema
    .createIndex("tenant_provisioning_jobs_status_scheduled_idx")
    .on("tenant_provisioning_jobs")
    .columns(["status", "scheduled_at"])
    .execute();

  await db.schema
    .createTable("platform_outbox")
    .addColumn("id", "uuid", (column) =>
      column.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("event_type", "text", (column) => column.notNull())
    .addColumn("aggregate_id", "text", (column) => column.notNull())
    .addColumn("idempotency_key", "text", (column) => column.notNull())
    .addColumn("payload", "jsonb", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column.notNull().defaultTo("pending"),
    )
    .addColumn("attempts", "integer", (column) =>
      column.notNull().defaultTo(0),
    )
    .addColumn("available_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("lease_expires_at", "timestamptz")
    .addColumn("processed_at", "timestamptz")
    .addUniqueConstraint("platform_outbox_idempotency_key_key", [
      "idempotency_key",
    ])
    .execute();

  await db.schema
    .createIndex("platform_outbox_status_available_idx")
    .on("platform_outbox")
    .columns(["status", "available_at"])
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema.dropTable("platform_outbox").execute();
  await db.schema.dropTable("tenant_provisioning_jobs").execute();
  await db.schema
    .alterTable("colleges")
    .dropColumn("official_domain")
    .execute();
}
