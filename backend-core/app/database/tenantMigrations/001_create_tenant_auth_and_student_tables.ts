import { sql, type Kysely } from "kysely";

import type { TenantDatabase } from "../../database";

export async function up(db: Kysely<TenantDatabase>): Promise<void> {
  await db.schema
    .createTable("college_settings")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("college_id", "uuid", (c) => c.notNull())
    .addColumn("timezone", "text", (c) => c.notNull().defaultTo("UTC"))
    .addColumn("locale", "text", (c) => c.notNull().defaultTo("en-US"))
    .addColumn("allow_student_registration", "boolean", (c) =>
      c.notNull().defaultTo(false)
    )
    .addColumn("require_staff_mfa", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("allow_custom_roles", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("authorization_version", "bigint", (c) => c.notNull().defaultTo(1))
    .addColumn("authentication_policy", "jsonb", (c) =>
      c.notNull().defaultTo(sql`'{}'::jsonb`)
    )
    .addColumn("configuration", "jsonb", (c) =>
      c.notNull().defaultTo(sql`'{}'::jsonb`)
    )
    .execute();

  await db.schema
    .createTable("departments")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("parent_department_id", "uuid")
    .addColumn("name", "text", (c) => c.notNull())
    .addColumn("code", "text", (c) => c.notNull())
    .addColumn("department_type", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("metadata", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("deleted_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("users")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull())
    .addColumn("display_name", "text", (c) => c.notNull())
    .addColumn("institutional_email", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("authorization_version", "bigint", (c) => c.notNull().defaultTo(1))
    .addColumn("invited_by_identity_id", "uuid")
    .addColumn("joined_at", "timestamptz")
    .addColumn("last_active_at", "timestamptz")
    .addColumn("deleted_at", "timestamptz")
    .addUniqueConstraint("users_identity_id_key", ["identity_id"])
    .execute();

  await db.schema
    .createTable("roles")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("name", "text", (c) => c.notNull())
    .addColumn("code", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("is_system_role", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("is_editable", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("created_by_identity_id", "uuid")
    .addColumn("deleted_at", "timestamptz")
    .addUniqueConstraint("roles_code_key", ["code"])
    .execute();

  await db.schema
    .createTable("permissions")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("code", "text", (c) => c.notNull())
    .addColumn("resource", "text", (c) => c.notNull())
    .addColumn("action", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("is_sensitive", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("is_delegable", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("introduced_in_version", "text", (c) => c.notNull().defaultTo("001"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addUniqueConstraint("permissions_code_key", ["code"])
    .execute();

  await db.schema
    .createTable("role_permissions")
    .addColumn("role_id", "uuid", (c) => c.notNull().references("roles.id"))
    .addColumn("permission_id", "uuid", (c) => c.notNull().references("permissions.id"))
    .addColumn("granted_by_identity_id", "uuid")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("role_permissions_pkey", ["role_id", "permission_id"])
    .execute();

  await db.schema
    .createTable("authorization_resources")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("parent_resource_id", "uuid")
    .addColumn("resource_type", "text", (c) => c.notNull())
    .addColumn("business_resource_id", "uuid", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .execute();

  await db.schema
    .createTable("authorization_scopes")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("parent_scope_id", "uuid")
    .addColumn("scope_type", "text", (c) => c.notNull())
    .addColumn("department_id", "uuid")
    .addColumn("self_user_id", "uuid")
    .addColumn("authorization_resource_id", "uuid")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .execute();

  await db.schema
    .createTable("user_role_assignments")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("role_id", "uuid", (c) => c.notNull().references("roles.id"))
    .addColumn("scope_id", "uuid", (c) =>
      c.notNull().references("authorization_scopes.id")
    )
    .addColumn("assigned_by_identity_id", "uuid")
    .addColumn("include_descendant_scopes", "boolean", (c) =>
      c.notNull().defaultTo(false)
    )
    .addColumn("assignment_source", "text", (c) => c.notNull().defaultTo("manual"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("valid_from", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("valid_until", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("user_invitations")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("invited_email", "text", (c) => c.notNull())
    .addColumn("created_by_identity_id", "uuid")
    .addColumn("accepted_user_id", "uuid")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("accepted_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("student_profiles")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("user_id", "uuid", (c) => c.notNull().references("users.id"))
    .addColumn("enrollment_number", "text", (c) => c.notNull())
    .addColumn("degree", "text")
    .addColumn("graduation_year", "integer")
    .addColumn("headline", "text")
    .addColumn("bio", "text")
    .addColumn("profile_version", "bigint", (c) => c.notNull().defaultTo(1))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addUniqueConstraint("student_profiles_user_id_key", ["user_id"])
    .execute();
}

export async function down(db: Kysely<TenantDatabase>): Promise<void> {
  const tables = [
    "student_profiles",
    "user_invitations",
    "user_role_assignments",
    "authorization_scopes",
    "authorization_resources",
    "role_permissions",
    "permissions",
    "roles",
    "users",
    "departments",
    "college_settings",
  ] as const;

  for (const table of tables) {
    await db.schema.dropTable(table).ifExists().execute();
  }
}
