import {
  sql,
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";

import type { PlatformDatabase } from "../../database";
import { createCollegeDatabaseService } from "../collegeDatabase/collegeDatabase.service";
import { createCollegesService } from "../colleges/colleges.service";
import { createIdentityTenantsService } from "../identityTenants/identityTenants.service";

type IdTableName = {
  [Table in keyof PlatformDatabase]: "id" extends keyof Selectable<
    PlatformDatabase[Table]
  >
    ? Table
    : never;
}[keyof PlatformDatabase];

type TableRow<Table extends IdTableName> = Selectable<
  PlatformDatabase[Table]
>;

type ServicePolicy<Table extends IdTableName> = {
  writable: readonly (keyof Insertable<PlatformDatabase[Table]> & string)[];
  updatable: readonly (keyof Updateable<PlatformDatabase[Table]> & string)[];
  hardDelete?: boolean;
  immutable?: boolean;
};

function assertAllowedFields(
  value: object,
  allowedFields: readonly string[],
  operation: string,
): void {
  const keys = Object.keys(value);
  if (keys.length === 0) {
    throw new Error(`${operation} requires at least one field`);
  }

  const unsupported = keys.filter((key) => !allowedFields.includes(key));
  if (unsupported.length > 0) {
    throw new Error(
      `${operation} contains unsupported fields: ${unsupported.join(", ")}`,
    );
  }
}

function assertPlainObject(value: object, operation: string): void {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new Error(`${operation} input must be a plain object`);
  }
}

function assertNoUndefinedFields(value: object, operation: string): void {
  const undefinedFields = Object.entries(value)
    .filter(([, fieldValue]) => fieldValue === undefined)
    .map(([key]) => key);
  if (undefinedFields.length > 0) {
    throw new Error(
      `${operation} contains undefined fields: ${undefinedFields.join(", ")}`,
    );
  }
}

function createIdTableService<Table extends IdTableName>(
  db: Kysely<PlatformDatabase>,
  table: Table,
  policy: ServicePolicy<Table>,
) {
  return {
    async create(
      input: Insertable<PlatformDatabase[Table]>,
    ): Promise<TableRow<Table>> {
      assertPlainObject(input, `Create ${table}`);
      assertAllowedFields(input, policy.writable, `Create ${table}`);
      assertNoUndefinedFields(input, `Create ${table}`);
      const entries = Object.entries(input);
      const result = await sql<TableRow<Table>>`
        insert into ${sql.table(table)}
          (${sql.join(entries.map(([field]) => sql.ref(field)))})
        values (${sql.join(entries.map(([, value]) => sql`${value}`))})
        returning *
      `.execute(db);
      const row = result.rows[0];
      if (!row) {
        throw new Error(`Create ${table} returned no row`);
      }
      return row;
    },

    async getById(id: string): Promise<TableRow<Table>> {
      const result = await sql<TableRow<Table>>`
        select * from ${sql.table(table)} where id = ${id} limit 1
      `.execute(db);
      const row = result.rows[0];

      if (!row) {
        throw new Error(`${table} record '${id}' was not found`);
      }

      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<
      TableRow<Table>[]
    > {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("limit must be an integer between 1 and 100");
      }
      if (!Number.isInteger(offset) || offset < 0) {
        throw new Error("offset must be a non-negative integer");
      }

      const result = await sql<TableRow<Table>>`
        select * from ${sql.table(table)}
        order by id
        limit ${limit} offset ${offset}
      `.execute(db);
      return result.rows;
    },

    async update(
      id: string,
      changes: Updateable<PlatformDatabase[Table]>,
    ): Promise<TableRow<Table>> {
      if (policy.immutable) {
        throw new Error(`${table} records are immutable`);
      }
      assertPlainObject(changes, `Update ${table}`);
      assertAllowedFields(changes, policy.updatable, `Update ${table}`);
      assertNoUndefinedFields(changes, `Update ${table}`);
      const entries = Object.entries(changes);
      const result = await sql<TableRow<Table>>`
        update ${sql.table(table)}
        set ${sql.join(entries.map(([field, value]) => sql`${sql.ref(field)} = ${value}`))}
        where id = ${id}
        returning *
      `.execute(db);
      const updated = result.rows[0];

      if (!updated) {
        throw new Error(`${table} record '${id}' was not found`);
      }

      return updated;
    },

    async delete(id: string): Promise<TableRow<Table>> {
      if (!policy.hardDelete) {
        throw new Error(
          `${table} does not support hard deletion; use its lifecycle update instead`,
        );
      }

      const result = await sql<TableRow<Table>>`
        delete from ${sql.table(table)} where id = ${id} returning *
      `.execute(db);
      const deleted = result.rows[0];

      if (!deleted) {
        throw new Error(`${table} record '${id}' was not found`);
      }

      return deleted;
    },
  };
}

function createPlatformRolePermissionsService(
  db: Kysely<PlatformDatabase>,
) {
  return {
    async create(input: Insertable<PlatformDatabase["platform_role_permissions"]>) {
      return db
        .insertInto("platform_role_permissions")
        .values(input)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async list(roleId?: string) {
      let query = db.selectFrom("platform_role_permissions").selectAll();
      if (roleId !== undefined) {
        query = query.where("role_id", "=", roleId);
      }
      return query.orderBy("role_id").orderBy("permission_id").execute();
    },

    async delete(roleId: string, permissionId: string) {
      const deleted = await db
        .deleteFrom("platform_role_permissions")
        .where("role_id", "=", roleId)
        .where("permission_id", "=", permissionId)
        .returningAll()
        .executeTakeFirst();
      if (!deleted) {
        throw new Error("Platform role permission was not found");
      }
      return deleted;
    },
  };
}

function createCollegeSsoAllowedDomainsService(
  db: Kysely<PlatformDatabase>,
) {
  return {
    async create(input: Insertable<PlatformDatabase["college_sso_allowed_domains"]>) {
      return db
        .insertInto("college_sso_allowed_domains")
        .values(input)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async list(policyId?: string) {
      let query = db.selectFrom("college_sso_allowed_domains").selectAll();
      if (policyId !== undefined) {
        query = query.where("policy_id", "=", policyId);
      }
      return query.orderBy("policy_id").orderBy("domain_id").execute();
    },

    async delete(policyId: string, domainId: string) {
      const deleted = await db
        .deleteFrom("college_sso_allowed_domains")
        .where("policy_id", "=", policyId)
        .where("domain_id", "=", domainId)
        .returningAll()
        .executeTakeFirst();
      if (!deleted) {
        throw new Error("College SSO allowed domain was not found");
      }
      return deleted;
    },
  };
}

export function createPlatformServices(db: Kysely<PlatformDatabase>) {
  return {
    colleges: createCollegesService(db),
    databaseClusters: createIdTableService(db, "database_clusters", {
      writable: [
        "name",
        "cloud_provider",
        "region",
        "host",
        "port",
        "max_tenants",
        "status",
      ],
      updatable: [
        "name",
        "cloud_provider",
        "region",
        "host",
        "port",
        "max_tenants",
        "status",
      ],
      hardDelete: true,
    }),
    collegeDatabases: createCollegeDatabaseService(db),
    collegeDomains: createIdTableService(db, "college_domains", {
      writable: [
        "college_id",
        "domain",
        "domain_type",
        "verification_status",
        "verification_token_hash",
        "verified_at",
        "revoked_at",
      ],
      updatable: [
        "domain",
        "domain_type",
        "verification_status",
        "verification_token_hash",
        "verified_at",
        "revoked_at",
        "updated_at",
      ],
    }),
    authProviders: createIdTableService(db, "auth_providers", {
      writable: [
        "college_id",
        "provider_type",
        "provider_code",
        "issuer",
        "client_id",
        "client_secret_ref",
        "redirect_uri",
        "status",
        "configuration",
      ],
      updatable: [
        "client_secret_ref",
        "redirect_uri",
        "status",
        "configuration",
        "updated_at",
      ],
    }),
    collegeSsoPolicies: createIdTableService(db, "college_sso_policies", {
      writable: [
        "college_id",
        "provider_id",
        "status",
        "require_workspace",
        "allow_personal_google",
        "allow_jit_registration",
        "require_mfa",
      ],
      updatable: [
        "status",
        "require_workspace",
        "allow_personal_google",
        "allow_jit_registration",
        "require_mfa",
        "updated_at",
      ],
      hardDelete: true,
    }),
    collegeSsoAllowedDomains: createCollegeSsoAllowedDomainsService(db),
    identities: createIdTableService(db, "identities", {
      writable: [
        "status",
        "security_version",
        "last_login_at",
        "deleted_at",
      ],
      updatable: [
        "status",
        "security_version",
        "last_login_at",
        "deleted_at",
        "updated_at",
      ],
    }),
    platformUsers: createIdTableService(db, "platform_users", {
      writable: ["identity_id", "display_name", "email", "status"],
      updatable: ["display_name", "email", "status", "updated_at"],
      hardDelete: true,
    }),
    identityIdentifiers: createIdTableService(db, "identity_identifiers", {
      writable: [
        "identity_id",
        "identifier_type",
        "lookup_hmac",
        "hmac_key_version",
        "verified_at",
        "revoked_at",
        "is_primary",
      ],
      updatable: ["verified_at", "revoked_at", "is_primary", "updated_at"],
    }),
    identityCredentials: createIdTableService(db, "identity_credentials", {
      writable: [
        "identity_id",
        "credential_type",
        "credential_hash",
        "algorithm",
        "expires_at",
        "revoked_at",
        "last_used_at",
      ],
      updatable: ["expires_at", "revoked_at", "last_used_at", "updated_at"],
    }),
    identityProviders: createIdTableService(db, "identity_providers", {
      writable: [
        "identity_id",
        "issuer",
        "provider_subject",
        "first_provider_id",
        "linked_at",
        "last_used_at",
        "revoked_at",
      ],
      updatable: ["last_used_at", "revoked_at", "updated_at"],
    }),
    identityTenants: createIdentityTenantsService(db),
    platformRoles: createIdTableService(db, "platform_roles", {
      writable: [
        "name",
        "code",
        "description",
        "is_system_role",
        "is_editable",
        "status",
      ],
      updatable: [
        "name",
        "description",
        "is_editable",
        "status",
        "updated_at",
      ],
      hardDelete: true,
    }),
    platformPermissions: createIdTableService(db, "platform_permissions", {
      writable: ["code", "resource", "action", "description", "status"],
      updatable: ["resource", "action", "description", "status"],
      hardDelete: true,
    }),
    platformRolePermissions: createPlatformRolePermissionsService(db),
    platformUserRoles: createIdTableService(db, "platform_user_roles", {
      writable: [
        "identity_id",
        "role_id",
        "assigned_by",
        "status",
        "valid_from",
        "valid_until",
        "revoked_at",
      ],
      updatable: ["status", "valid_until", "revoked_at", "updated_at"],
    }),
    tenantAccessGrants: createIdTableService(db, "tenant_access_grants", {
      writable: [
        "identity_id",
        "college_id",
        "approved_by",
        "tenant_role_id",
        "tenant_scope_id",
        "reason",
        "ticket_reference",
        "status",
        "valid_from",
        "valid_until",
        "revoked_at",
      ],
      updatable: ["status", "valid_until", "revoked_at", "updated_at"],
    }),
    authSessions: createIdTableService(db, "auth_sessions", {
      writable: [
        "identity_id",
        "membership_id",
        "access_grant_id",
        "session_context",
        "device_id",
        "device_type",
        "ip_address",
        "user_agent",
        "authentication_method",
        "mfa_verified",
        "status",
        "last_active_at",
        "expires_at",
        "revoked_at",
      ],
      updatable: ["status", "last_active_at", "expires_at", "revoked_at"],
    }),
    refreshTokens: createIdTableService(db, "refresh_tokens", {
      writable: [
        "session_id",
        "parent_token_id",
        "token_family_id",
        "token_hash",
        "issued_at",
        "expires_at",
        "consumed_at",
        "revoked_at",
      ],
      updatable: ["consumed_at", "revoked_at"],
    }),
    mfaMethods: createIdTableService(db, "mfa_methods", {
      writable: [
        "identity_id",
        "method_type",
        "encrypted_secret_ref",
        "credential_metadata",
        "is_primary",
        "status",
        "verified_at",
        "last_used_at",
      ],
      updatable: [
        "is_primary",
        "status",
        "verified_at",
        "last_used_at",
      ],
    }),
    mfaRecoveryCodes: createIdTableService(db, "mfa_recovery_codes", {
      writable: ["identity_id", "code_hash", "used_at", "revoked_at"],
      updatable: ["used_at", "revoked_at"],
    }),
    authChallenges: createIdTableService(db, "auth_challenges", {
      writable: [
        "identity_id",
        "college_id",
        "challenge_type",
        "destination_hmac",
        "challenge_hash",
        "attempt_count",
        "max_attempts",
        "status",
        "expires_at",
        "consumed_at",
      ],
      updatable: ["attempt_count", "status", "consumed_at"],
    }),
    oauthLoginAttempts: createIdTableService(db, "oauth_login_attempts", {
      writable: [
        "college_id",
        "provider_id",
        "state_hash",
        "nonce_hash",
        "pkce_verifier_secret_ref",
        "browser_binding_hash",
        "redirect_uri",
        "status",
        "expires_at",
        "consumed_at",
      ],
      updatable: ["status", "consumed_at"],
    }),
    invitations: createIdTableService(db, "invitations", {
      writable: [
        "college_id",
        "invited_by",
        "accepted_by",
        "invited_identity_id",
        "tenant_invitation_id",
        "invitation_type",
        "email_lookup_hmac",
        "hmac_key_version",
        "token_hash",
        "status",
        "expires_at",
        "accepted_at",
        "revoked_at",
      ],
      updatable: ["accepted_by", "status", "accepted_at", "revoked_at"],
    }),
    authAuditLogs: createIdTableService(db, "auth_audit_logs", {
      writable: [
        "identity_id",
        "college_id",
        "session_id",
        "event_type",
        "event_status",
        "ip_address",
        "user_agent",
        "correlation_id",
        "metadata",
      ],
      updatable: [],
      immutable: true,
    }),
    tenantProvisioningJobs: createIdTableService(
      db,
      "tenant_provisioning_jobs",
      {
        writable: [
          "college_id",
          "job_type",
          "idempotency_key",
          "status",
          "attempts",
          "scheduled_at",
          "lease_expires_at",
          "error_message",
          "payload",
        ],
        updatable: [
          "status",
          "attempts",
          "scheduled_at",
          "lease_expires_at",
          "error_message",
          "payload",
          "updated_at",
        ],
      },
    ),
    platformOutbox: createIdTableService(db, "platform_outbox", {
      writable: [
        "event_type",
        "aggregate_id",
        "idempotency_key",
        "payload",
        "status",
        "attempts",
        "available_at",
        "lease_expires_at",
        "processed_at",
      ],
      updatable: [
        "status",
        "attempts",
        "available_at",
        "lease_expires_at",
        "processed_at",
        "updated_at",
      ],
    }),
    aiModelPrices: createIdTableService(db, "ai_model_prices", {
      writable: [
        "provider",
        "model",
        "pricing_version",
        "currency",
        "input_per_million",
        "output_per_million",
        "cached_input_per_million",
        "reasoning_per_million",
        "effective_from",
        "effective_until",
      ],
      updatable: [
        "input_per_million",
        "output_per_million",
        "cached_input_per_million",
        "reasoning_per_million",
        "effective_until",
        "updated_at",
      ],
      hardDelete: true,
    }),
  };
}

export type PlatformServices = ReturnType<typeof createPlatformServices>;
