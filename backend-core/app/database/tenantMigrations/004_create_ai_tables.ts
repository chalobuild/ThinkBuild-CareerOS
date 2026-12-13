import { sql, type Kysely } from "kysely";
import type { TenantDatabase } from "../../database";

export async function up(db: Kysely<TenantDatabase>): Promise<void> {
  await db.schema
    .createTable("ai_conversations")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("feature", "text", (c) => c.notNull())
    .addColumn("title", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("deleted_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("ai_messages")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("conversation_id", "uuid", (c) =>
      c.notNull().references("ai_conversations.id")
    )
    .addColumn("role", "text", (c) => c.notNull())
    .addColumn("content", "text", (c) => c.notNull())
    .addColumn("metadata", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();

  await db.schema
    .createTable("ai_usage_limits")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("scope_type", "text", (c) => c.notNull()) // 'user' | 'college'
    .addColumn("scope_key", "text", (c) => c.notNull())  // userId | collegeId
    .addColumn("feature", "text", (c) => c.notNull().defaultTo("*"))
    .addColumn("period_type", "text", (c) => c.notNull().defaultTo("monthly"))
    .addColumn("max_tokens", "bigint")
    .addColumn("max_requests", "bigint")
    .addColumn("max_cost_usd", "numeric")
    .addColumn("is_hard_limit", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .execute();

  await db.schema
    .createTable("ai_usage_counters")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("limit_id", "uuid", (c) =>
      c.notNull().references("ai_usage_limits.id")
    )
    .addColumn("consumed_tokens", "bigint", (c) => c.notNull().defaultTo(0))
    .addColumn("consumed_requests", "bigint", (c) => c.notNull().defaultTo(0))
    .addColumn("consumed_cost_usd", "numeric", (c) => c.notNull().defaultTo(0))
    .addColumn("reserved_tokens", "bigint", (c) => c.notNull().defaultTo(0))
    .addColumn("reserved_requests", "bigint", (c) => c.notNull().defaultTo(0))
    .addColumn("reserved_cost_usd", "numeric", (c) => c.notNull().defaultTo(0))
    .addColumn("period_start", "timestamptz", (c) => c.notNull())
    .addColumn("period_end", "timestamptz", (c) => c.notNull())
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("ai_usage_reservations")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("counter_id", "uuid", (c) =>
      c.notNull().references("ai_usage_counters.id")
    )
    .addColumn("request_id", "text", (c) => c.notNull())
    .addColumn("reserved_tokens", "bigint", (c) => c.notNull())
    .addColumn("reserved_requests", "bigint", (c) => c.notNull())
    .addColumn("reserved_cost_usd", "numeric", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("reserved"))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("reconciled_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("ai_usage_logs")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("agent_run_id", "uuid")
    .addColumn("request_id", "text", (c) => c.notNull())
    .addColumn("provider_call_id", "text", (c) => c.notNull())
    .addColumn("user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("department_id", "uuid")
    .addColumn("conversation_id", "uuid")
    .addColumn("feature", "text", (c) => c.notNull())
    .addColumn("provider", "text", (c) => c.notNull())
    .addColumn("model", "text", (c) => c.notNull())
    .addColumn("input_tokens", "integer", (c) => c.notNull().defaultTo(0))
    .addColumn("output_tokens", "integer", (c) => c.notNull().defaultTo(0))
    .addColumn("reasoning_tokens", "integer", (c) => c.notNull().defaultTo(0))
    .addColumn("cached_input_tokens", "integer", (c) => c.notNull().defaultTo(0))
    .addColumn("estimated_cost_usd", "numeric", (c) => c.notNull().defaultTo(0))
    .addColumn("pricing_version", "text", (c) => c.notNull().defaultTo("v1"))
    .addColumn("latency_ms", "integer")
    .addColumn("status", "text", (c) => c.notNull())
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<TenantDatabase>): Promise<void> {
  for (const table of [
    "ai_usage_logs",
    "ai_usage_reservations",
    "ai_usage_counters",
    "ai_usage_limits",
    "ai_messages",
    "ai_conversations",
  ] as const) {
    await db.schema.dropTable(table).ifExists().execute();
  }
}