# Auth & SSO Future Implementation Guide (`@gmail.com` & Tenant Routing)

> **Status:** Deferred — waiting on tenant controllers, tenant routers, and client-side student pre-creation endpoints to be implemented first.

## 1. Problem Statement
Some colleges do not issue institutional email domains (e.g., `@college.edu`) to students. Instead, college admins pre-create/import students using personal `@gmail.com` addresses.

Because `gmail.com` is shared across all tenants, `college_domains` (`resolveTenantByDomain`) cannot map `@gmail.com` to a single college.

---

## 2. Prerequisites (Tenant & Student Provisioning)
When a college admin creates/imports a student with a personal `@gmail.com` email:
1. Create or reuse the platform `identities` row and `identity_identifiers` row (`identifier_type = 'email'`, `lookup_hmac = computeEmailHmac(email)`).
2. Create the `users` row in that college's tenant database (`college_databases`).
3. Link them in `identity_tenants` (`identity_id`, `college_id`, `tenant_user_id`, `status = 'active'`).
4. Configure that college's `college_sso_policies` row as:
   - `allow_personal_google: true`
   - `require_workspace: false`
   - `allow_jit_registration: false` *(critical: prevents arbitrary `@gmail.com` users from auto-registering into the college)*

---

## 3. Planned Updates to `modules/auth/sso`

### A. Directory Fallback in `domainResolver.service.ts`
- Update discovery (`POST /auth/sso/discover`) so that when `resolveTenantByDomain(email)` returns `null` (e.g. `gmail.com`):
  1. Compute `lookup_hmac = computeEmailHmac(email)`.
  2. Query `identity_identifiers` → `identity_tenants` (`status = 'active'`) → `colleges` (`status = 'active'`, `deleted_at IS NULL`).
  3. Return the matched college(s) and their active `auth_providers` / `college_sso_policies`:
     - **0 matches**: user is not pre-provisioned in any college.
     - **1 match**: return the single `collegeId` so the frontend can start Google OIDC scoped to that college.
     - **Multiple matches**: return the list of colleges so the user can choose which college to sign into.

### B. Callback Fallback in `oidc.service.ts`
In `handleOidcCallback`, when `attempt.college_id` is `null` (generic "Continue with Google" flow without prior tenant selection):
1. First try `resolveTenantByDomain(hd || emailDomain)`.
2. If `null` (personal `@gmail.com`), fall back to `identity_identifiers` (`lookup_hmac = computeEmailHmac(email)`) → `identity_tenants` (`status = 'active'`).
3. If multiple active college memberships exist for that Gmail, return a short-lived tenant-selection token/list instead of guessing a single tenant.
4. Once `collegeId` is resolved, enforce `college_sso_policies` (`allow_personal_google = true`, `require_workspace = false`, and `allow_jit_registration = false` for personal Gmail).

### C. College-Branded Entry URLs (Alternative)
If the login UI uses a college-scoped URL (e.g. `<slug>.careeros.com` or `/c/:slug/login`), pass `collegeId` directly to `GET /auth/sso/google/start?collegeId=...`. `handleOidcCallback` will already have `attempt.college_id` and will only verify that the user has a pre-created `identity_tenants` membership for that college.

---

## 4. Identifying Normal Auth vs. SSO Users
- **Active/historical sessions**: `auth_sessions.authentication_method` stores `"password"` for normal login vs `"oidc_<provider_code>"` (e.g., `"oidc_google"`) for OIDC SSO.
- **Audit logs**: `auth_audit_logs.event_type` stores `"login"` vs `"oidc_sso_login"`.
- **Per-identity usage**: compare `identity_credentials.last_used_at` (`credential_type = 'password'`) against `identity_providers.last_used_at`.
