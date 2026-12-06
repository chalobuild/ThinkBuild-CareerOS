export type SuperAdminSection =
  | 'sign_in_mfa'
  | 'overview'
  | 'onboarding_requests'
  | 'colleges'
  | 'provisioning_jobs'
  | 'database_clusters'
  | 'databases_migrations'
  | 'event_outbox'
  | 'domains'
  | 'providers_sso'
  | 'identities'
  | 'platform_team'
  | 'roles_permissions'
  | 'support_access'
  | 'sessions_mfa'
  | 'invitations'
  | 'challenges_oauth'
  | 'audit_log'
  | 'model_pricing'
  | 'empty_error_states'
  | 'build_checklist';

export type TenantStatus = 'active' | 'provisioning' | 'failed' | 'suspended';
export type MigrationStatus = 'completed' | 'pending' | 'failed';

export interface TenantRecord {
  id: string;
  name: string;
  code: string;
  domain: string;
  status: TenantStatus;
  database: string;
  cluster: string;
  schemaCurrent: number | null;
  schemaTarget: number;
  migration: MigrationStatus;
  createdAt: string;
}

export interface OnboardingRequestRecord {
  id: string;
  collegeName: string;
  code: string;
  domain: string;
  requesterEmail: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface ClusterRecord {
  id: string;
  name: string;
  shortName: string;
  region: string;
  status: 'active' | 'degraded' | 'maintenance';
  usedTenants: number;
  maxTenants: number;
  pgVersion: string;
  cpuPercent: number;
  storageUsedGb: number;
  storageMaxGb: number;
}

export interface OnboardingJobRecord {
  id: string;
  tenantName: string;
  tenantCode: string;
  type: 'provision_db' | 'schema_migration' | 'seed_roles';
  status: 'running' | 'queued' | 'completed' | 'failed';
  progress: number;
  startedAt: string;
  error?: string;
}

export interface OutboxEventRecord {
  id: string;
  event: string;
  aggregate: string;
  status: 'processed' | 'failed' | 'pending';
  attempts: number;
  available: string;
  processed: string;
}

export interface CollegeDomainRecord {
  id: string;
  domain: string;
  college: string;
  type: 'primary' | 'workspace';
  verification: 'verified' | 'pending' | 'revoked';
  verifiedAt: string;
}

export interface SsoProviderRecord {
  id: string;
  college: string;
  provider: 'Google Workspace' | 'SAML 2.0' | 'OIDC' | 'None';
  enabled: boolean;
  enforced: boolean;
  issuer: string;
}

export interface GlobalIdentityRecord {
  id: string;
  name: string;
  emailHmacHint: string;
  exactEmail: string;
  status: 'active' | 'suspended';
  colleges: number;
  lastSignIn: string;
}

export interface PlatformTeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  mfaEnabled: boolean;
  status: 'active' | 'invited';
}

export interface RolePermissionRecord {
  id: string;
  role: string;
  description: string;
  scopes: string[];
}

export interface SupportAccessRecord {
  id: string;
  tenantName: string;
  requestedBy: string;
  reason: string;
  scope: 'read_only' | 'full_admin';
  status: 'pending' | 'active' | 'revoked';
  expiresAt: string;
}

export interface OperatorSessionRecord {
  id: string;
  operator: string;
  ip: string;
  mfaVerified: boolean;
  lastActive: string;
  current: boolean;
}

export interface InvitationRecord {
  id: string;
  college: string;
  type: 'college admin' | 'member';
  invitedBy: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  expires: string;
}

export interface AuthChallengeRecord {
  id: string;
  type: string;
  college: string;
  attempts: string;
  status: 'consumed' | 'locked' | 'pending';
  expires: string;
}

export interface OAuthAttemptRecord {
  id: string;
  college: string;
  provider: string;
  status: 'consumed' | 'expired' | 'failed';
  expires: string;
}

export interface AuthAuditLogRecord {
  id: string;
  time: string;
  identity: string;
  college: string;
  event: string;
  result: 'success' | 'failure';
  ip: string;
  correlation: string;
}

export interface AiModelPricingRecord {
  id: string;
  model: string;
  provider: string;
  inputPer1MTokensUsd: number;
  outputPer1MTokensUsd: number;
  markupPercent: number;
  monthlyQuotaCredits: number;
  enabled: boolean;
}

export interface DesignStateRule {
  state: string;
  whatToShow: string;
}

export interface BuildChecklistData {
  dataModelGaps: { gap: string; whyItMatters: string }[];
  apiGroups: { group: string; operations: string }[];
  suggestedOrder: { phase: string; scope: string }[];
  boundary: { rule: string; detail: string }[];
}

export interface OperatorMfaStatus {
  email: string;
  role: string;
  mfaEnrolled: boolean;
  method: 'TOTP' | 'WebAuthn';
  recoveryCodesRemaining: number;
  lastVerified: string;
}

export interface SuperAdminPayload {
  operatorMfa: OperatorMfaStatus;
  tenants: TenantRecord[];
  onboardingRequests: OnboardingRequestRecord[];
  clusters: ClusterRecord[];
  jobs: OnboardingJobRecord[];
  outboxEvents: OutboxEventRecord[];
  collegeDomains: CollegeDomainRecord[];
  ssoProviders: SsoProviderRecord[];
  identities: GlobalIdentityRecord[];
  platformTeam: PlatformTeamMember[];
  rolesPermissions: RolePermissionRecord[];
  supportGrants: SupportAccessRecord[];
  sessions: OperatorSessionRecord[];
  invitations: InvitationRecord[];
  authChallenges: AuthChallengeRecord[];
  oauthAttempts: OAuthAttemptRecord[];
  auditLogs: AuthAuditLogRecord[];
  aiPricing: AiModelPricingRecord[];
  designStates: DesignStateRule[];
  buildChecklist: BuildChecklistData;
}

export const SUPER_ADMIN_FALLBACK_DATA: SuperAdminPayload = {
  operatorMfa: {
    email: 'owner.one@careeros.io',
    role: 'Platform Owner',
    mfaEnrolled: true,
    method: 'TOTP',
    recoveryCodesRemaining: 8,
    lastVerified: '22:41',
  },
  tenants: [
    {
      id: 'ten_01',
      name: 'Northfield Institute of Technology',
      code: 'NFIT',
      domain: 'northfield.example',
      status: 'active',
      database: 't_8f2a91c4',
      cluster: 'mumbai-01',
      schemaCurrent: 3,
      schemaTarget: 3,
      migration: 'completed',
      createdAt: '2026-08-14T09:15:00Z',
    },
    {
      id: 'ten_02',
      name: 'Lakeview College of Engineering',
      code: 'LVCE',
      domain: 'lakeview.example',
      status: 'active',
      database: 't_41bd07e9',
      cluster: 'mumbai-01',
      schemaCurrent: 3,
      schemaTarget: 3,
      migration: 'completed',
      createdAt: '2026-09-02T11:30:00Z',
    },
    {
      id: 'ten_03',
      name: 'Cedar Valley University',
      code: 'CVU',
      domain: 'cedarvalley.example',
      status: 'provisioning',
      database: 't_c93e5a12',
      cluster: 'mumbai-01',
      schemaCurrent: null,
      schemaTarget: 3,
      migration: 'pending',
      createdAt: '2026-12-05T14:20:00Z',
    },
    {
      id: 'ten_04',
      name: 'Harbor School of Management',
      code: 'HSM',
      domain: 'harbor.example',
      status: 'failed',
      database: 't_07aa3f5d',
      cluster: 'mumbai-01',
      schemaCurrent: null,
      schemaTarget: 3,
      migration: 'failed',
      createdAt: '2026-12-04T16:45:00Z',
    },
    {
      id: 'ten_05',
      name: 'Riverside Arts and Science College',
      code: 'RASC',
      domain: 'riverside.example',
      status: 'active',
      database: 't_b6104e8a',
      cluster: 'mumbai-02',
      schemaCurrent: 3,
      schemaTarget: 3,
      migration: 'completed',
      createdAt: '2026-10-11T08:00:00Z',
    },
    {
      id: 'ten_06',
      name: 'Summit Polytechnic',
      code: 'SMTP',
      domain: 'summit.example',
      status: 'active',
      database: 't_2d7c88f0',
      cluster: 'mumbai-02',
      schemaCurrent: 2,
      schemaTarget: 3,
      migration: 'pending',
      createdAt: '2026-11-05T10:12:00Z',
    },
    {
      id: 'ten_07',
      name: 'Pinecrest Business School',
      code: 'PCBS',
      domain: 'pinecrest.example',
      status: 'suspended',
      database: 't_e5509ab3',
      cluster: 'mumbai-02',
      schemaCurrent: 3,
      schemaTarget: 3,
      migration: 'completed',
      createdAt: '2026-07-21T13:40:00Z',
    },
  ],
  onboardingRequests: [
    {
      id: 'req_01',
      collegeName: 'Cedar Valley University',
      code: 'CVU',
      domain: 'cedarvalley.example',
      requesterEmail: 'tpo@cedarvalley.example',
      submittedAt: '2026-12-05T14:15:00Z',
      status: 'approved',
    },
    {
      id: 'req_02',
      collegeName: 'Oakridge Institute of Science',
      code: 'OIS',
      domain: 'oakridge.example',
      requesterEmail: 'dean@oakridge.example',
      submittedAt: '2026-12-05T19:40:00Z',
      status: 'pending',
    },
  ],
  clusters: [
    {
      id: 'cls_01',
      name: 'cluster-mumbai-01',
      shortName: 'mumbai-01',
      region: 'ap-south-1',
      status: 'active',
      usedTenants: 3,
      maxTenants: 10,
      pgVersion: 'PostgreSQL 16.4',
      cpuPercent: 34,
      storageUsedGb: 142,
      storageMaxGb: 500,
    },
    {
      id: 'cls_02',
      name: 'cluster-mumbai-02',
      shortName: 'mumbai-02',
      region: 'ap-south-1',
      status: 'active',
      usedTenants: 2,
      maxTenants: 5,
      pgVersion: 'PostgreSQL 16.4',
      cpuPercent: 28,
      storageUsedGb: 86,
      storageMaxGb: 250,
    },
  ],
  jobs: [
    {
      id: 'job_901',
      tenantName: 'Cedar Valley University',
      tenantCode: 'CVU',
      type: 'provision_db',
      status: 'running',
      progress: 65,
      startedAt: '2026-12-05T17:52:00Z',
    },
    {
      id: 'job_900',
      tenantName: 'Harbor School of Management',
      tenantCode: 'HSM',
      type: 'schema_migration',
      status: 'failed',
      progress: 40,
      startedAt: '2026-12-04T16:48:00Z',
      error: 'DDL lock timeout on table placement_drives_v3',
    },
    {
      id: 'job_899',
      tenantName: 'Summit Polytechnic',
      tenantCode: 'SMTP',
      type: 'schema_migration',
      status: 'queued',
      progress: 0,
      startedAt: '2026-12-05T17:58:00Z',
    },
    {
      id: 'job_898',
      tenantName: 'Riverside Arts and Science College',
      tenantCode: 'RASC',
      type: 'seed_roles',
      status: 'completed',
      progress: 100,
      startedAt: '2026-10-11T08:05:00Z',
    },
  ],
  outboxEvents: [
    {
      id: 'out_01',
      event: 'college.onboard.requested',
      aggregate: 'Cedar Valley',
      status: 'processed',
      attempts: 1,
      available: '23:01',
      processed: '23:02',
    },
    {
      id: 'out_02',
      event: 'college.onboard.requested',
      aggregate: 'Harbor',
      status: 'failed',
      attempts: 3,
      available: '17:40',
      processed: 'not yet',
    },
  ],
  collegeDomains: [
    {
      id: 'dom_01',
      domain: 'northfield.example',
      college: 'Northfield',
      type: 'primary',
      verification: 'verified',
      verifiedAt: '12 Aug',
    },
    {
      id: 'dom_02',
      domain: 'students.northfield.example',
      college: 'Northfield',
      type: 'workspace',
      verification: 'pending',
      verifiedAt: 'not yet',
    },
    {
      id: 'dom_03',
      domain: 'harbor.example',
      college: 'Harbor',
      type: 'primary',
      verification: 'pending',
      verifiedAt: 'not yet',
    },
  ],
  ssoProviders: [
    {
      id: 'sso_01',
      college: 'Northfield',
      provider: 'Google Workspace',
      enabled: true,
      enforced: true,
      issuer: 'https://accounts.google.com/o/oauth2/v2/auth',
    },
    {
      id: 'sso_02',
      college: 'Lakeview',
      provider: 'SAML 2.0',
      enabled: true,
      enforced: false,
      issuer: 'https://idp.lakeview.example/saml/metadata',
    },
    {
      id: 'sso_03',
      college: 'Cedar Valley',
      provider: 'OIDC',
      enabled: false,
      enforced: false,
      issuer: 'https://auth.cedarvalley.example',
    },
  ],
  identities: [
    {
      id: 'id_01',
      name: 'Asha Sample',
      emailHmacHint: 'hmac_a94f...12c',
      exactEmail: 'asha@northfield.example',
      status: 'active',
      colleges: 2,
      lastSignIn: '5 Dec',
    },
    {
      id: 'id_02',
      name: 'Ravi Example',
      emailHmacHint: 'hmac_7b31...9e0',
      exactEmail: 'ravi@harbor.example',
      status: 'suspended',
      colleges: 1,
      lastSignIn: '20 Nov',
    },
  ],
  platformTeam: [
    {
      id: 'tm_01',
      name: 'Owner One',
      email: 'owner.one@careeros.io',
      role: 'Platform Owner',
      mfaEnabled: true,
      status: 'active',
    },
    {
      id: 'tm_02',
      name: 'Infra Lead',
      email: 'infra@careeros.io',
      role: 'Infra Admin',
      mfaEnabled: true,
      status: 'active',
    },
    {
      id: 'tm_03',
      name: 'Security Auditor',
      email: 'sec@careeros.io',
      role: 'Security Auditor',
      mfaEnabled: false,
      status: 'invited',
    },
  ],
  rolesPermissions: [
    {
      id: 'rp_01',
      role: 'Platform Owner',
      description: 'Full platform control including team, billing, and break-glass approvals.',
      scopes: ['colleges:*', 'infra:*', 'security:*', 'team:*', 'pricing:*'],
    },
    {
      id: 'rp_02',
      role: 'Infra Admin',
      description: 'Manage database clusters, provisioning jobs, migrations, and outbox replay.',
      scopes: ['colleges:read', 'infra:*'],
    },
    {
      id: 'rp_03',
      role: 'Security Auditor',
      description: 'Read-only access to auth audit logs, challenges, sessions, and support grants.',
      scopes: ['audit:read', 'security:read', 'identities:read'],
    },
  ],
  supportGrants: [
    {
      id: 'sup_01',
      tenantName: 'Harbor School of Management',
      requestedBy: 'ops-oncall@careeros.io',
      reason: 'Investigate failed v3 schema migration lock',
      scope: 'full_admin',
      status: 'active',
      expiresAt: '2026-12-06T02:00:00Z',
    },
    {
      id: 'sup_02',
      tenantName: 'Summit Polytechnic',
      requestedBy: 'tpo-support@careeros.io',
      reason: 'Verify placement drive CSV import mapping',
      scope: 'read_only',
      status: 'pending',
      expiresAt: '2026-12-06T04:00:00Z',
    },
  ],
  sessions: [
    {
      id: 'ses_01',
      operator: 'Owner One',
      ip: '203.0.113.4',
      mfaVerified: true,
      lastActive: '22:41',
      current: true,
    },
    {
      id: 'ses_02',
      operator: 'Infra Lead',
      ip: '198.51.100.22',
      mfaVerified: true,
      lastActive: '21:15',
      current: false,
    },
  ],
  invitations: [
    {
      id: 'inv_01',
      college: 'Cedar Valley',
      type: 'college admin',
      invitedBy: 'Owner One',
      status: 'pending',
      expires: '12 Dec',
    },
    {
      id: 'inv_02',
      college: 'Northfield',
      type: 'member',
      invitedBy: 'College admin',
      status: 'accepted',
      expires: 'done',
    },
    {
      id: 'inv_03',
      college: 'Harbor',
      type: 'college admin',
      invitedBy: 'Owner One',
      status: 'expired',
      expires: '1 Dec',
    },
  ],
  authChallenges: [
    {
      id: 'ch_01',
      type: 'email OTP',
      college: 'Northfield',
      attempts: '1 / 5',
      status: 'consumed',
      expires: '22:15',
    },
    {
      id: 'ch_02',
      type: 'email OTP',
      college: 'Lakeview',
      attempts: '5 / 5',
      status: 'locked',
      expires: '21:00',
    },
  ],
  oauthAttempts: [
    {
      id: 'oa_01',
      college: 'Northfield',
      provider: 'google-shared',
      status: 'consumed',
      expires: '22:41',
    },
    {
      id: 'oa_02',
      college: 'Lakeview',
      provider: 'google-shared',
      status: 'expired',
      expires: '18:05',
    },
  ],
  auditLogs: [
    {
      id: 'aud_01',
      time: '22:41',
      identity: 'Owner One',
      college: 'platform',
      event: 'login',
      result: 'success',
      ip: '203.0.113.4',
      correlation: 'c-1001',
    },
    {
      id: 'aud_02',
      time: '19:03',
      identity: 'Asha Sample',
      college: 'Northfield',
      event: 'mfa',
      result: 'failure',
      ip: '198.51.100.7',
      correlation: 'c-0998',
    },
  ],
  aiPricing: [
    {
      id: 'ai_01',
      model: 'gemini-2.5-flash',
      provider: 'Google',
      inputPer1MTokensUsd: 0.15,
      outputPer1MTokensUsd: 0.6,
      markupPercent: 25,
      monthlyQuotaCredits: 50000,
      enabled: true,
    },
    {
      id: 'ai_02',
      model: 'gemini-2.5-pro',
      provider: 'Google',
      inputPer1MTokensUsd: 1.25,
      outputPer1MTokensUsd: 5.0,
      markupPercent: 30,
      monthlyQuotaCredits: 15000,
      enabled: true,
    },
    {
      id: 'ai_03',
      model: 'text-embedding-004',
      provider: 'Google',
      inputPer1MTokensUsd: 0.02,
      outputPer1MTokensUsd: 0,
      markupPercent: 15,
      monthlyQuotaCredits: 200000,
      enabled: true,
    },
  ],
  designStates: [
    { state: 'Loading', whatToShow: 'Skeleton rows; actions disabled' },
    { state: 'Empty', whatToShow: 'What this is and the first action' },
    { state: 'No match', whatToShow: 'Clear filters button' },
    { state: 'Error', whatToShow: 'Plain message, retry, correlation ID' },
    { state: 'Forbidden', whatToShow: 'Name the missing permission' },
    { state: 'Conflict', whatToShow: 'Record changed: reload before saving' },
    { state: 'Session expired', whatToShow: 'Return to sign in, then back here' },
    { state: 'Long lists', whatToShow: 'Server-side paging, sort and filter' },
  ],
  buildChecklist: {
    dataModelGaps: [
      { gap: 'Onboarding request table', whyItMatters: 'Public sign-ups need approval first' },
      { gap: 'Admin action audit table', whyItMatters: 'auth_audit_logs covers authentication only' },
      { gap: 'Grant request states', whyItMatters: 'Confirm approve and reject are supported' },
      { gap: 'Job step tracking', whyItMatters: 'Needed to show progress' },
      { gap: 'Plans and billing', whyItMatters: 'No tables; out of scope unless wanted' },
    ],
    apiGroups: [
      { group: 'Auth', operations: 'sign in, MFA, sessions' },
      { group: 'Colleges', operations: 'list, update, suspend, archive' },
      { group: 'Requests', operations: 'submit, approve, reject' },
      { group: 'Infrastructure', operations: 'clusters, databases, jobs, outbox' },
      { group: 'Sign-in config', operations: 'domains, providers, policies' },
      { group: 'People', operations: 'identities, operators, roles' },
      { group: 'Security', operations: 'grants, invitations, audit' },
      { group: 'Pricing', operations: 'list and add versions' },
    ],
    suggestedOrder: [
      { phase: '1', scope: 'Missing migrations, platform auth, roles, audit' },
      { phase: '2', scope: 'Colleges, requests, jobs, clusters' },
      { phase: '3', scope: 'Domains, SSO, identities, support access' },
      { phase: '4', scope: 'Migration rollout, outbox, pricing' },
    ],
    boundary: [
      { rule: 'No tenant records here', detail: 'Students, resumes and AI chats stay in tenant databases' },
      { rule: 'Cross-tenant AI usage', detail: 'Would need a separate aggregated feed' },
    ],
  },
};
