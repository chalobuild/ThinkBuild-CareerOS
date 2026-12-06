Remaining APIs Needed for the Super Admin Dashboard
1. Access & Operate (Sign in & MFA, Overview)
POST /api/super-admin/auth/login & POST /api/super-admin/auth/logout — Platform operator sign-in/out
GET /api/super-admin/auth/me — Current operator profile & MFA status
POST /api/super-admin/auth/mfa/enroll & POST /api/super-admin/auth/mfa/verify — TOTP/WebAuthn enrollment and verification
GET /api/super-admin/overview — Aggregated dashboard payload (KPIs, cluster health, failed jobs/outbox counts)
2. Tenants (Onboarding requests, Colleges)
GET /api/super-admin/onboarding-requests — List public college sign-up requests
POST /api/super-admin/onboarding-requests/:id/approve & .../reject — Approve or reject requests
GET /api/super-admin/colleges — List all colleges with database, cluster, schema version, and migration state (with search & status filtering)
PATCH /api/super-admin/colleges/:id — Update college status (active / suspended / archived)
3. Infrastructure (Provisioning jobs, Database clusters, Databases & migrations, Event outbox)
GET /api/super-admin/provisioning-jobs — List all provisioning/migration jobs (not just by :jobId)
POST /api/super-admin/provisioning-jobs/:jobId/retry — Retry a failed job
GET /api/super-admin/clusters & POST /api/super-admin/clusters — List and register database clusters
GET /api/super-admin/databases — List all tenant databases and schema versions
POST /api/super-admin/databases/:collegeId/migrate — Trigger schema migration for a tenant DB
GET /api/super-admin/outbox — List platform_outbox events (with redacted payloads)
POST /api/super-admin/outbox/:id/replay (or bulk replay) — Replay failed outbox events
4. Sign-in (Domains, Providers & SSO)
GET /api/super-admin/domains & POST /api/super-admin/domains — List and add college_domains
POST /api/super-admin/domains/:id/verify — Re-check DNS verification
DELETE /api/super-admin/domains/:id (or POST .../revoke) — Revoke a domain
GET /api/super-admin/sso-providers & PATCH /api/super-admin/sso-providers/:id — List SSO providers and toggle enforcement
5. People (Identities, Platform team, Roles & permissions)
GET /api/super-admin/identities & POST /api/super-admin/identities/lookup — List/lookup global identities by exact email (keyed HMAC)
PATCH /api/super-admin/identities/:id — Suspend or reactivate a global identity
GET /api/super-admin/team & POST /api/super-admin/team/invite — List and invite platform operators
GET /api/super-admin/roles — List platform RBAC roles and permission scopes
6. Security (Support access, Sessions & MFA, Invitations, Challenges & OAuth, Audit log)
GET /api/super-admin/support-grants & POST /api/super-admin/support-grants — List and create time-boxed support access grants
POST /api/super-admin/support-grants/:id/approve & .../revoke — Approve or revoke break-glass grants
GET /api/super-admin/sessions & DELETE /api/super-admin/sessions/:id — List and revoke active operator sessions
GET /api/super-admin/invitations & POST /api/super-admin/invitations — List and send platform-routed invitations
POST /api/super-admin/invitations/:id/resend & .../revoke — Resend or revoke invitations
GET /api/super-admin/auth-challenges & GET /api/super-admin/oauth-attempts — Read-only troubleshooting views (auth_challenges, oauth_login_attempts)
GET /api/super-admin/audit-logs & GET /api/super-admin/audit-logs/export — Filterable auth_audit_logs + CSV range export
7. AI (Model pricing)
GET /api/super-admin/ai-pricing — List model token pricing, markups, and monthly quotas
POST /api/super-admin/ai-pricing & PATCH /api/super-admin/ai-pricing/:id — Add pricing versions or enable/disable models