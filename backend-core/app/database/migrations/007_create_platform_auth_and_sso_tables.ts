import { sql, type Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";

export async function up(db: Kysely<PlatformDatabase>): Promise<void> {
  await db.schema
    .createTable("college_domains")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("college_id", "uuid", (c) => c.notNull().references("colleges.id"))
    .addColumn("domain", "text", (c) => c.notNull())
    .addColumn("domain_type", "text", (c) => c.notNull())
    .addColumn("verification_status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("verification_token_hash", "text")
    .addColumn("verified_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addUniqueConstraint("college_domains_domain_key", ["domain"])
    .execute();

  await db.schema
    .createTable("auth_providers")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("college_id", "uuid", (c) => c.references("colleges.id"))
    .addColumn("provider_type", "text", (c) => c.notNull())
    .addColumn("provider_code", "text", (c) => c.notNull())
    .addColumn("issuer", "text", (c) => c.notNull())
    .addColumn("client_id", "text", (c) => c.notNull())
    .addColumn("client_secret_ref", "text")
    .addColumn("redirect_uri", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("configuration", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();

  await db.schema
    .createTable("college_sso_policies")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("college_id", "uuid", (c) => c.notNull().references("colleges.id"))
    .addColumn("provider_id", "uuid", (c) => c.notNull().references("auth_providers.id"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("require_workspace", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("allow_personal_google", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("allow_jit_registration", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("require_mfa", "boolean", (c) => c.notNull().defaultTo(false))
    .execute();

  await db.schema
    .createTable("college_sso_allowed_domains")
    .addColumn("policy_id", "uuid", (c) =>
      c.notNull().references("college_sso_policies.id")
    )
    .addColumn("domain_id", "uuid", (c) => c.notNull().references("college_domains.id"))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("college_id", "uuid", (c) => c.notNull().references("colleges.id"))
    .addPrimaryKeyConstraint("college_sso_allowed_domains_pkey", ["policy_id", "domain_id"])
    .execute();

  await db.schema
    .createTable("platform_users")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("display_name", "text", (c) => c.notNull())
    .addColumn("email", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addUniqueConstraint("platform_users_email_key", ["email"])
    .execute();

  await db.schema
    .createTable("identity_identifiers")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("identifier_type", "text", (c) => c.notNull())
    .addColumn("lookup_hmac", "text", (c) => c.notNull())
    .addColumn("hmac_key_version", "integer", (c) => c.notNull().defaultTo(1))
    .addColumn("verified_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addColumn("is_primary", "boolean", (c) => c.notNull().defaultTo(false))
    .execute();

  await db.schema
    .createTable("identity_credentials")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("credential_type", "text", (c) => c.notNull())
    .addColumn("credential_hash", "text", (c) => c.notNull())
    .addColumn("algorithm", "text", (c) => c.notNull())
    .addColumn("expires_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addColumn("last_used_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("identity_providers")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("issuer", "text", (c) => c.notNull())
    .addColumn("provider_subject", "text", (c) => c.notNull())
    .addColumn("first_provider_id", "uuid", (c) =>
      c.notNull().references("auth_providers.id")
    )
    .addColumn("linked_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("last_used_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("platform_roles")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("name", "text", (c) => c.notNull())
    .addColumn("code", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("is_system_role", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("is_editable", "boolean", (c) => c.notNull().defaultTo(true))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addUniqueConstraint("platform_roles_code_key", ["code"])
    .execute();

  await db.schema
    .createTable("platform_permissions")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("code", "text", (c) => c.notNull())
    .addColumn("resource", "text", (c) => c.notNull())
    .addColumn("action", "text", (c) => c.notNull())
    .addColumn("description", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("platform_permissions_code_key", ["code"])
    .execute();

  await db.schema
    .createTable("platform_role_permissions")
    .addColumn("role_id", "uuid", (c) => c.notNull().references("platform_roles.id"))
    .addColumn("permission_id", "uuid", (c) =>
      c.notNull().references("platform_permissions.id")
    )
    .addColumn("granted_by", "uuid", (c) => c.references("identities.id"))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("platform_role_permissions_pkey", ["role_id", "permission_id"])
    .execute();

  await db.schema
    .createTable("platform_user_roles")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("role_id", "uuid", (c) => c.notNull().references("platform_roles.id"))
    .addColumn("assigned_by", "uuid", (c) => c.references("identities.id"))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("valid_from", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("valid_until", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("tenant_access_grants")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("college_id", "uuid", (c) => c.notNull().references("colleges.id"))
    .addColumn("approved_by", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("tenant_role_id", "uuid", (c) => c.notNull())
    .addColumn("tenant_scope_id", "uuid", (c) => c.notNull())
    .addColumn("reason", "text", (c) => c.notNull())
    .addColumn("ticket_reference", "text")
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("valid_from", "timestamptz", (c) => c.notNull())
    .addColumn("valid_until", "timestamptz", (c) => c.notNull())
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("auth_sessions")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("membership_id", "uuid", (c) => c.references("identity_tenants.id"))
    .addColumn("access_grant_id", "uuid", (c) =>
      c.references("tenant_access_grants.id")
    )
    .addColumn("session_context", "text", (c) => c.notNull())
    .addColumn("device_id", "text")
    .addColumn("device_type", "text")
    .addColumn("ip_address", "text")
    .addColumn("user_agent", "text")
    .addColumn("authentication_method", "text", (c) => c.notNull())
    .addColumn("mfa_verified", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("active"))
    .addColumn("last_active_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("revoked_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("refresh_tokens")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("session_id", "uuid", (c) => c.notNull().references("auth_sessions.id"))
    .addColumn("parent_token_id", "uuid")
    .addColumn("token_family_id", "uuid", (c) => c.notNull())
    .addColumn("token_hash", "text", (c) => c.notNull())
    .addColumn("issued_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("consumed_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("mfa_methods")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("method_type", "text", (c) => c.notNull())
    .addColumn("encrypted_secret_ref", "text")
    .addColumn("credential_metadata", "jsonb", (c) =>
      c.notNull().defaultTo(sql`'{}'::jsonb`)
    )
    .addColumn("is_primary", "boolean", (c) => c.notNull().defaultTo(false))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("verified_at", "timestamptz")
    .addColumn("last_used_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("mfa_recovery_codes")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("identity_id", "uuid", (c) => c.notNull().references("identities.id"))
    .addColumn("code_hash", "text", (c) => c.notNull())
    .addColumn("used_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("auth_challenges")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("identity_id", "uuid", (c) => c.references("identities.id"))
    .addColumn("college_id", "uuid", (c) => c.references("colleges.id"))
    .addColumn("challenge_type", "text", (c) => c.notNull())
    .addColumn("destination_hmac", "text")
    .addColumn("challenge_hash", "text", (c) => c.notNull())
    .addColumn("attempt_count", "integer", (c) => c.notNull().defaultTo(0))
    .addColumn("max_attempts", "integer", (c) => c.notNull().defaultTo(5))
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("consumed_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("oauth_login_attempts")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("college_id", "uuid", (c) => c.references("colleges.id"))
    .addColumn("provider_id", "uuid", (c) => c.notNull().references("auth_providers.id"))
    .addColumn("state_hash", "text", (c) => c.notNull())
    .addColumn("nonce_hash", "text", (c) => c.notNull())
    .addColumn("pkce_verifier_secret_ref", "text", (c) => c.notNull())
    .addColumn("browser_binding_hash", "text", (c) => c.notNull())
    .addColumn("redirect_uri", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("consumed_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("invitations")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("college_id", "uuid", (c) => c.notNull().references("colleges.id"))
    .addColumn("invited_by", "uuid", (c) => c.references("identities.id"))
    .addColumn("accepted_by", "uuid", (c) => c.references("identities.id"))
    .addColumn("invited_identity_id", "uuid", (c) => c.references("identities.id"))
    .addColumn("tenant_invitation_id", "uuid", (c) => c.notNull())
    .addColumn("invitation_type", "text", (c) => c.notNull())
    .addColumn("email_lookup_hmac", "text", (c) => c.notNull())
    .addColumn("hmac_key_version", "integer", (c) => c.notNull().defaultTo(1))
    .addColumn("token_hash", "text", (c) => c.notNull())
    .addColumn("status", "text", (c) => c.notNull().defaultTo("pending"))
    .addColumn("expires_at", "timestamptz", (c) => c.notNull())
    .addColumn("accepted_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("auth_audit_logs")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("identity_id", "uuid", (c) => c.references("identities.id"))
    .addColumn("college_id", "uuid", (c) => c.references("colleges.id"))
    .addColumn("session_id", "uuid", (c) => c.references("auth_sessions.id"))
    .addColumn("event_type", "text", (c) => c.notNull())
    .addColumn("event_status", "text", (c) => c.notNull())
    .addColumn("ip_address", "text")
    .addColumn("user_agent", "text")
    .addColumn("correlation_id", "text", (c) => c.notNull())
    .addColumn("metadata", "jsonb", (c) => c.notNull().defaultTo(sql`'{}'::jsonb`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("ai_model_prices")
    .addColumn("id", "uuid", (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn("created_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn("provider", "text", (c) => c.notNull())
    .addColumn("model", "text", (c) => c.notNull())
    .addColumn("pricing_version", "text", (c) => c.notNull())
    .addColumn("currency", "text", (c) => c.notNull().defaultTo("USD"))
    .addColumn("input_per_million", "numeric", (c) => c.notNull())
    .addColumn("output_per_million", "numeric", (c) => c.notNull())
    .addColumn("cached_input_per_million", "numeric")
    .addColumn("reasoning_per_million", "numeric")
    .addColumn("effective_from", "timestamptz", (c) => c.notNull())
    .addColumn("effective_until", "timestamptz")
    .execute();

  // Seed default platform_owner role for super-admin creation
  await db
    .insertInto("platform_roles")
    .values({
      name: "Platform Owner",
      code: "platform_owner",
      description: "Full platform super-admin access",
      is_system_role: true,
      is_editable: false,
      status: "active",
    })
    .onConflict((oc) => oc.column("code").doNothing())
    .execute();
}

export async function down(db: Kysely<PlatformDatabase>): Promise<void> {
  const tables = [
    "ai_model_prices",
    "auth_audit_logs",
    "invitations",
    "oauth_login_attempts",
    "auth_challenges",
    "mfa_recovery_codes",
    "mfa_methods",
    "refresh_tokens",
    "auth_sessions",
    "tenant_access_grants",
    "platform_user_roles",
    "platform_role_permissions",
    "platform_permissions",
    "platform_roles",
    "identity_providers",
    "identity_credentials",
    "identity_identifiers",
    "platform_users",
    "college_sso_allowed_domains",
    "college_sso_policies",
    "auth_providers",
    "college_domains",
  ] as const;

  for (const table of tables) {
    await db.schema.dropTable(table).ifExists().execute();
  }
}
