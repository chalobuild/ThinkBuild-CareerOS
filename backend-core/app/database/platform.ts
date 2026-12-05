// Shared control-plane database. Tenant user IDs are logical references, not PostgreSQL foreign keys.
// identity_identifiers (HMAC email lookup) + identity_tenants form the login-routing directory.
import type { Generated } from "kysely";
import type { GeneratedTimestamp, Timestamp, PgNumeric, JsonColumn, NullableTimestamp, NullablePgNumeric, GeneratedJsonColumn, GeneratedPgBigInt } from "./common";

export interface  CollegesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_code: string;
  name: string;
  slug: string;
  official_domain: string;
  status: Generated<string>;
  metadata: GeneratedJsonColumn;
  deleted_at: NullableTimestamp;
}

export interface DatabaseClustersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  cloud_provider: string;
  region: string;
  host: string;
  port: Generated<number>;
  max_tenants: number;
  status: Generated<string>;
}

export interface CollegeDatabasesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string;
  cluster_id: string;
  database_name: string;
  credentials_secret_ref: string;
  schema_version: string | null;
  target_schema_version: string;
  migration_status: Generated<string>;
  status: Generated<string>;
  provisioned_at: NullableTimestamp;
  last_migrated_at: NullableTimestamp;
}

export interface CollegeDomainsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string;
  domain: string;
  domain_type: string;
  verification_status: Generated<string>;
  verification_token_hash: string | null;
  verified_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface AuthProvidersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string | null;
  provider_type: string;
  provider_code: string;
  issuer: string;
  client_id: string;
  client_secret_ref: string | null;
  redirect_uri: string;
  status: Generated<string>;
  configuration: GeneratedJsonColumn;
}

export interface CollegeSsoPoliciesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string;
  provider_id: string;
  status: Generated<string>;
  require_workspace: Generated<boolean>;
  allow_personal_google: Generated<boolean>;
  allow_jit_registration: Generated<boolean>;
  require_mfa: Generated<boolean>;
}

export interface CollegeSsoAllowedDomainsTable {
  policy_id: string;
  domain_id: string;
  created_at: GeneratedTimestamp;
  college_id: string;
}

export interface IdentitiesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  status: Generated<string>;
  security_version: GeneratedPgBigInt;
  last_login_at: NullableTimestamp;
  deleted_at: NullableTimestamp;
  first_name: string;
  last_name: string;
  avatar_url: string;
}

export interface PlatformUsersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  display_name: string;
  email: string;
  status: Generated<string>;
}

export interface IdentityIdentifiersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  identifier_type: string;
  lookup_hmac: string;
  hmac_key_version: number;
  verified_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
  is_primary: Generated<boolean>;
}

export interface IdentityCredentialsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  credential_type: string;
  credential_hash: string;
  algorithm: string;
  expires_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
  last_used_at: NullableTimestamp;
}

export interface IdentityProvidersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  issuer: string;
  provider_subject: string;
  first_provider_id: string;
  linked_at: GeneratedTimestamp;
  last_used_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface IdentityTenantsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  college_id: string;
  tenant_user_id: string;
  status: Generated<string>;
  joined_at: NullableTimestamp;
  suspended_at: NullableTimestamp;
  membership_version: GeneratedPgBigInt;
}

export interface PlatformRolesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  code: string;
  description: string | null;
  is_system_role: Generated<boolean>;
  is_editable: Generated<boolean>;
  status: Generated<string>;
}

export interface PlatformPermissionsTable {
  id: Generated<string>;
  code: string;
  resource: string;
  action: string;
  description: string | null;
  status: Generated<string>;
  created_at: GeneratedTimestamp;
}

export interface PlatformRolePermissionsTable {
  role_id: string;
  permission_id: string;
  granted_by: string | null;
  created_at: GeneratedTimestamp;
}

export interface PlatformUserRolesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  role_id: string;
  assigned_by: string | null;
  status: Generated<string>;
  valid_from: GeneratedTimestamp;
  valid_until: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface TenantAccessGrantsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  college_id: string;
  approved_by: string;
  tenant_role_id: string;
  tenant_scope_id: string;
  reason: string;
  ticket_reference: string | null;
  status: Generated<string>;
  valid_from: Timestamp;
  valid_until: Timestamp;
  revoked_at: NullableTimestamp;
}

export interface AuthSessionsTable {
  id: Generated<string>;
  identity_id: string;
  membership_id: string | null;
  access_grant_id: string | null;
  session_context: string;
  device_id: string | null;
  device_type: string | null;
  ip_address: string | null;
  user_agent: string | null;
  authentication_method: string;
  mfa_verified: Generated<boolean>;
  status: Generated<string>;
  last_active_at: GeneratedTimestamp;
  expires_at: Timestamp;
  revoked_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface RefreshTokensTable {
  id: Generated<string>;
  session_id: string;
  parent_token_id: string | null;
  token_family_id: string;
  token_hash: string;
  issued_at: GeneratedTimestamp;
  expires_at: Timestamp;
  consumed_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface MfaMethodsTable {
  id: Generated<string>;
  identity_id: string;
  method_type: string;
  encrypted_secret_ref: string | null;
  credential_metadata: GeneratedJsonColumn;
  is_primary: Generated<boolean>;
  status: Generated<string>;
  verified_at: NullableTimestamp;
  last_used_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface MfaRecoveryCodesTable {
  id: Generated<string>;
  identity_id: string;
  code_hash: string;
  used_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface AuthChallengesTable {
  id: Generated<string>;
  identity_id: string | null;
  college_id: string | null;
  challenge_type: string;
  destination_hmac: string | null;
  challenge_hash: string;
  attempt_count: Generated<number>;
  max_attempts: Generated<number>;
  status: Generated<string>;
  expires_at: Timestamp;
  consumed_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface OauthLoginAttemptsTable {
  id: Generated<string>;
  college_id: string | null;
  provider_id: string;
  state_hash: string;
  nonce_hash: string;
  pkce_verifier_secret_ref: string;
  browser_binding_hash: string;
  redirect_uri: string;
  status: Generated<string>;
  expires_at: Timestamp;
  consumed_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface InvitationsTable {
  id: Generated<string>;
  college_id: string;
  invited_by: string | null;
  accepted_by: string | null;
  invited_identity_id: string | null;
  tenant_invitation_id: string;
  invitation_type: string;
  email_lookup_hmac: string;
  hmac_key_version: number;
  token_hash: string;
  status: Generated<string>;
  expires_at: Timestamp;
  accepted_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
  created_at: GeneratedTimestamp;
}

export interface AuthAuditLogsTable {
  id: Generated<string>;
  identity_id: string | null;
  college_id: string | null;
  session_id: string | null;
  event_type: string;
  event_status: string;
  ip_address: string | null;
  user_agent: string | null;
  correlation_id: string;
  metadata: GeneratedJsonColumn;
  created_at: GeneratedTimestamp;
}

export interface TenantProvisioningJobsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string;
  job_type: string;
  idempotency_key: string;
  status: Generated<string>;
  attempts: Generated<number>;
  scheduled_at: GeneratedTimestamp;
  lease_expires_at: NullableTimestamp;
  error_message: string | null;
  payload: GeneratedJsonColumn;
}

export interface PlatformOutboxTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  event_type: string;
  aggregate_id: string;
  idempotency_key: string;
  payload: JsonColumn;
  status: Generated<string>;
  attempts: Generated<number>;
  available_at: GeneratedTimestamp;
  lease_expires_at: NullableTimestamp;
  processed_at: NullableTimestamp;
}

export interface AiModelPricesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  provider: string;
  model: string;
  pricing_version: string;
  currency: Generated<string>;
  input_per_million: PgNumeric;
  output_per_million: PgNumeric;
  cached_input_per_million: NullablePgNumeric;
  reasoning_per_million: NullablePgNumeric;
  effective_from: Timestamp;
  effective_until: NullableTimestamp;
}

export interface PlatformDatabase {
  colleges: CollegesTable;
  database_clusters: DatabaseClustersTable;
  college_databases: CollegeDatabasesTable;
  college_domains: CollegeDomainsTable;
  auth_providers: AuthProvidersTable;
  college_sso_policies: CollegeSsoPoliciesTable;
  college_sso_allowed_domains: CollegeSsoAllowedDomainsTable;
  identities: IdentitiesTable;
  platform_users: PlatformUsersTable;
  identity_identifiers: IdentityIdentifiersTable;
  identity_credentials: IdentityCredentialsTable;
  identity_providers: IdentityProvidersTable;
  identity_tenants: IdentityTenantsTable;
  platform_roles: PlatformRolesTable;
  platform_permissions: PlatformPermissionsTable;
  platform_role_permissions: PlatformRolePermissionsTable;
  platform_user_roles: PlatformUserRolesTable;
  tenant_access_grants: TenantAccessGrantsTable;
  auth_sessions: AuthSessionsTable;
  refresh_tokens: RefreshTokensTable;
  mfa_methods: MfaMethodsTable;
  mfa_recovery_codes: MfaRecoveryCodesTable;
  auth_challenges: AuthChallengesTable;
  oauth_login_attempts: OauthLoginAttemptsTable;
  invitations: InvitationsTable;
  auth_audit_logs: AuthAuditLogsTable;
  tenant_provisioning_jobs: TenantProvisioningJobsTable;
  platform_outbox: PlatformOutboxTable;
  ai_model_prices: AiModelPricesTable;
}
