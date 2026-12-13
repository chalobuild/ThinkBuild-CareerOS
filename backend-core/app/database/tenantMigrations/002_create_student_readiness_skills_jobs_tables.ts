import { sql, type Kysely } from "kysely";
import type { TenantDatabase } from "../../database";

export async function up(db: Kysely<TenantDatabase>): Promise<void> {
  await db.schema
    .createTable("student_academic_records")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("academic_period", "text", (c) => c.notNull())
    .addColumn("institution_name", "text")
    .addColumn("record_type", "text", (c) => c.notNull())
    .addColumn("metric_name", "text", (c) => c.notNull())
    .addColumn("metric_value", "numeric", (c) => c.notNull())
    .addColumn("max_value", "numeric")
    .addColumn("verification_status", "text", (c) => c.notNull().defaultTo("pending"))
    .execute();

  await db.schema
    .createTable("skills")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("name", "text", (c) => c.notNull())
    .addColumn("normalized_name", "text", (c) => c.notNull())
    .addColumn("category", "text")
    .addColumn("description", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addUniqueConstraint("skills_normalized_name_key", ["normalized_name"])
    .execute();

  await db.schema
    .createTable("student_skills")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("skill_id", "uuid", (c) => c.notNull().references("skills.id"))
    .addColumn("proficiency", "text")
    .addColumn("verification_status", "text", (c) => c.notNull().defaultTo("unverified"))
    .addColumn("last_assessed_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("assessments")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("title", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("assessment_type", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("version", "integer", (c) => c.notNull().defaultTo(1))
    .addColumn("configuration", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();

  await db.schema
    .createTable("student_assessments")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("assessment_id", "uuid", (c) => c.notNull().references("assessments.id"))
    .addColumn("attempt_number", "integer", (c) => c.notNull().defaultTo(1))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("assigned"))
    .addColumn("started_at", "timestamptz")
    .addColumn("submitted_at", "timestamptz")
    .addColumn("completed_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("student_achievements")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("title", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("awarded_on", "date")
    .addColumn("verification_status", "text", (c) => c.notNull().defaultTo("pending"))
    .execute();

  await db.schema
    .createTable("student_integrations")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("provider", "text", (c) => c.notNull())
    .addColumn("external_subject", "text")
    .addColumn("profile_url", "text")
    .addColumn("credential_secret_ref", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("connected"))
    .addColumn("last_synced_at", "timestamptz")
    .addColumn("metadata", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();

  await db.schema
    .createTable("student_readiness_scores")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("score", "numeric", (c) => c.notNull())
    .addColumn("scoring_version", "text", (c) => c.notNull())
    .addColumn("components", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("evaluated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("student_evidence")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("source_type", "text", (c) => c.notNull())
    .addColumn("source_id", "text", (c) => c.notNull())
    .addColumn("source_version", "text")
    .addColumn("summary", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .execute();

  await db.schema
    .createTable("verification_records")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("evidence_id", "uuid", (c) => c.notNull().references("student_evidence.id"))
    .addColumn("verified_by_user_id", "uuid")
    .addColumn("verification_type", "text", (c) => c.notNull())
    .addColumn("decision", "text", (c) => c.notNull())
    .addColumn("notes", "text")
    .addColumn("metadata", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("verified_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("expires_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("job_descriptions")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("created_by_user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("title", "text", (c) => c.notNull())
    .addColumn("company_name", "text")
    .addColumn("source_type", "text", (c) => c.notNull())
    .addColumn("source_resource_id", "uuid")
    .addColumn("raw_text", "text", (c) => c.notNull())
    .addColumn("parsed_requirements", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("content_hash", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .execute();

  await db.schema
    .createTable("resume_ats_evaluations")
    .ifNotExists()
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("student_id", "uuid", (c) => c.notNull().references("student_profiles.id"))
    .addColumn("resume_version_id", "uuid", (c) => c.notNull())
    .addColumn("job_description_id", "uuid")
    .addColumn("scoring_version", "text", (c) => c.notNull())
    .addColumn("overall_score", "numeric", (c) => c.notNull())
    .addColumn("components", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("evaluated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<TenantDatabase>): Promise<void> {
  const tables = [
    "resume_ats_evaluations",
    "job_descriptions",
    "verification_records",
    "student_evidence",
    "student_readiness_scores",
    "student_integrations",
    "student_achievements",
    "student_assessments",
    "assessments",
    "student_skills",
    "skills",
    "student_academic_records",
  ] as const;

  for (const table of tables) {
    await db.schema.dropTable(table).ifExists().execute();
  }
}
