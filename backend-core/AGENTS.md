# CareerOS `backend-core` — Platform Data Model & Flow Completion Roadmap

This document tracks the remaining platform flows for `PlatformDatabase` (`app/database/platform.ts`) and the recommended order of implementation.

For personal `@gmail.com` SSO and student pre-creation details, also see [app/modules/auth/sso/AGENTS.md](app/modules/auth/sso/AGENTS.md).

---

## Current Status

### Implemented & Mounted (`app/main.ts`)
- `/tenants` — College DB onboarding & provisioning (`modules/collegeDatabase/`)
- `/auth/sso` — Domain-based tenant discovery & OIDC SSO (`modules/auth/sso/`)
- `/super-admin/sign-in` — College domain verification/revocation & OIDC provider/policy management (`modules/super-admin/sign-in/`)

---

## Remaining Flows (In Recommended Order)

### Step 1: Super-Admin Auth Middleware, Controller & Router
**Services already exist** in `modules/super-admin/*` (`superAdmin.service.ts`), but `superAdmin.controller.ts` is empty and there is no `superAdmin.router.ts` or auth guard.
- **Auth Guard**: `requireSuperAdmin(requireMfa = true)` using `verifyPlatformSession(token, requireMfa)` from `modules/super-admin/auth/auth.service.ts`.
- **Auth Endpoints**: `POST /super-admin/auth/login`, `POST /super-admin/auth/mfa/enroll`, `POST /super-admin/auth/mfa/verify`, `GET /super-admin/auth/me`, `POST /super-admin/auth/logout`.
- **Platform Endpoints**:
  - `GET /super-admin/overview` (`getPlatformOverview`)
  - Tenants: `colleges.service.ts`, `onboardingRequests.service.ts`
  - Infrastructure: `clusters.service.ts`, `databases.service.ts`, `provisioningJobs.service.ts`, `outbox.service.ts`
  - People & RBAC: `identities.service.ts`, `platformTeam.service.ts`, `roles.service.ts`
  - Security: `sessions.service.ts`, `invitations.service.ts`, `challenges.service.ts`, `auditLogs.service.ts`, `supportAccess.service.ts`
  - AI Pricing: `modelPricing.service.ts`
  - Runtime Configs: mount `modules/configs/runtimeConfig.controller.ts`

### Step 2: Standard User Auth & Tenant Context Middleware (`/auth/*`)
- **Password Login** (`POST /auth/login`): look up `identity_identifiers` (`lookup_hmac`) + `identity_credentials` (`credential_type = 'password'`), check `identity_tenants`, issue `auth_sessions` (`authentication_method = 'password'`) + `refresh_tokens` + JWT, log to `auth_audit_logs`.
- **Token Refresh** (`POST /auth/refresh`): rotate `refresh_tokens` (verify `token_hash`, `consumed_at IS NULL`, `revoked_at IS NULL`, `expires_at > NOW()`, revoke family on reuse).
- **Logout** (`POST /auth/logout`): revoke `auth_sessions` and `refresh_tokens`.
- **Tenant Context Middleware** (`requireTenantAuth`): verify JWT (`ctx === 'tenant'`), validate active `auth_sessions` & `identity_tenants`, resolve `college_databases.credentials_secret_ref` → attach `tenantDb` connection to `req`.
- **Tenant Switching** (`POST /auth/switch-tenant`): switch active `college_id` when an `identity_id` has multiple `identity_tenants` memberships.

### Step 3: Invitations & Client Student Pre-Creation (`/invitations/*`)
- **Pre-Create / Bulk Import Students**: college admin provides emails (including `@gmail.com` when colleges have no institutional domain) → create `identities` + `identity_identifiers` (`lookup_hmac`) + tenant `users` + `identity_tenants` (`status = 'active'`).
- **Create & Accept Invitations**: insert `invitations` (`email_lookup_hmac`, `token_hash`, `tenant_invitation_id`) and accept via `POST /invitations/accept` to activate `identity_tenants`.

### Step 4: Tenant User MFA & SSO Allowed-Domain Endpoints
- **User MFA** (`/auth/mfa/*`): TOTP enrollment & verification (`mfa_methods`, `mfa_recovery_codes`) when `college_sso_policies.require_mfa` or `college_settings.require_staff_mfa` is `true`.
- **SSO Allowed Domains**: attach/detach `college_sso_allowed_domains` to an existing `policy_id` in `modules/super-admin/sign-in/`.
