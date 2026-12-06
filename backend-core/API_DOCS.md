# CareerOS `backend-core` API Documentation & Postman cURLs

> **Base URL (local):** `http://localhost:3000`  
> Every `curl` below can be pasted directly into **Postman → Import → Raw text**.

---

## Authentication Headers

- **Tenant User / TPO / College Admin Token:**  
  `Authorization: Bearer <TENANT_ACCESS_TOKEN>`
- **Super-Admin Token (MFA-verified):**  
  `Authorization: Bearer <SUPER_ADMIN_TOKEN>`

---

## 1. Standard User Auth (`/auth`)

### `POST /auth/login`
Authenticate a tenant user with email & password.
```bash
curl --location 'http://localhost:3000/auth/login' \
--header 'Content-Type: application/json' \
--data-raw '{
  "email": "tpo@mit.edu",
  "password": "TpoPassword!2026"
}'
```

### `POST /auth/refresh`
Rotate a refresh token and issue a new `accessToken` + `refreshToken`.
```bash
curl --location 'http://localhost:3000/auth/refresh' \
--header 'Content-Type: application/json' \
--data '{
  "refreshToken": "<REFRESH_TOKEN>"
}'
```

### `GET /auth/me`
Get the currently authenticated tenant session context (`identityId`, `sessionId`, `collegeId`, `tenantUserId`, `authMethod`).
```bash
curl --location 'http://localhost:3000/auth/me' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>'
```

### `POST /auth/switch-tenant`
Switch active college membership for a user who belongs to multiple colleges.
```bash
curl --location 'http://localhost:3000/auth/switch-tenant' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "collegeId": "<TARGET_COLLEGE_UUID>"
}'
```

### `POST /auth/mfa/enroll`
Enroll TOTP MFA for the authenticated tenant user. Returns `otpAuthUrl`, `secret`, and `recoveryCodes`.
```bash
curl --location 'http://localhost:3000/auth/mfa/enroll' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "label": "tpo@mit.edu"
}'
```

### `POST /auth/mfa/verify`
Verify a 6-digit TOTP code (or recovery code) and upgrade the session JWT (`mfa: true`).
```bash
curl --location 'http://localhost:3000/auth/mfa/verify' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "code": "123456"
}'
```

### `POST /auth/logout`
Revoke the current tenant session and its refresh tokens.
```bash
curl --location --request POST 'http://localhost:3000/auth/logout' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>'
```

---

## 2. Domain Discovery & OIDC SSO (`/auth/sso`)

### `POST /auth/sso/discover` (also `GET`)
Identify the college tenant from an email or domain:
- Institutional domains (`student@mit.edu`) resolve via `college_domains` (`resolutionType: "domain"`).
- Pre-created personal `@gmail.com` students resolve via `identity_identifiers` → `identity_tenants` (`resolutionType: "directory"` or `"multiple_tenants"`).
```bash
curl --location 'http://localhost:3000/auth/sso/discover' \
--header 'Content-Type: application/json' \
--data-raw '{
  "email": "student@mit.edu"
}'
```

### `GET /auth/sso/google/start` (or `/auth/sso/oidc/start` / `/:providerCode/start`)
Start OIDC + PKCE login. Pass `mode=json` to receive `{ authorizationUrl }` instead of an HTTP 302 redirect.
```bash
curl --location 'http://localhost:3000/auth/sso/google/start?email=student%40mit.edu&mode=json'
```

### `GET /auth/sso/oidc/callback` (or `/:providerCode/callback`)
OIDC redirect callback handled by the browser (requires `code`, `state`, and the `careeros_oidc_bind` HttpOnly cookie set by `/start`).
```bash
curl --location 'http://localhost:3000/auth/sso/oidc/callback?code=<AUTH_CODE>&state=<STATE>' \
--header 'Cookie: careeros_oidc_bind=<BIND_COOKIE>'
```

### `POST /auth/sso/select-tenant`
Complete login when `handleOidcCallback` returns `requiresTenantSelection: true` with a `selectionToken` (e.g. a `@gmail.com` student enrolled in multiple colleges).
```bash
curl --location 'http://localhost:3000/auth/sso/select-tenant' \
--header 'Content-Type: application/json' \
--data '{
  "selectionToken": "<SELECTION_JWT>",
  "collegeId": "<COLLEGE_UUID>"
}'
```

---

## 3. Student Pre-Creation & Bulk Excel Upload (`/students`)
> Requires `Authorization: Bearer <TENANT_ACCESS_TOKEN>` with tenant role `college_admin` or `tpo`.

### `POST /students`
Pre-create a single student (supports both institutional and `@gmail.com` emails).
```bash
curl --location 'http://localhost:3000/students' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "email": "student@gmail.com",
  "firstName": "Aarav",
  "lastName": "Sharma",
  "enrollmentNumber": "ENR2026001",
  "degree": "B.Tech",
  "graduationYear": 2027
}'
```

### `POST /students/bulk-upload`
Bulk-import students from an `.xlsx` or `.csv` file (`multipart/form-data` field `file`).  
Supported headers: `email` (required), `first_name` + `last_name` (or `full_name`), `enrollment_number`, `degree`, `graduation_year`, `headline`.
```bash
curl --location 'http://localhost:3000/students/bulk-upload' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--form 'file=@"/path/to/students.xlsx"'
```

### `POST /students/colleges/:collegeId/bulk-upload`
Same bulk upload with explicit `:collegeId` path parameter.
```bash
curl --location 'http://localhost:3000/students/colleges/<COLLEGE_UUID>/bulk-upload' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--form 'file=@"/path/to/students.xlsx"'
```

---

## 4. Invitations (`/invitations`)

### `POST /invitations`
Create a platform + tenant invitation (`college_admin` or `tpo` required).
```bash
curl --location 'http://localhost:3000/invitations' \
--header 'Authorization: Bearer <TENANT_ACCESS_TOKEN>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "email": "staff@mit.edu",
  "invitationType": "tpo",
  "expiresInHours": 72
}'
```

### `POST /invitations/accept`
Accept an invitation token, create/link identity + optional password, and activate college membership.
```bash
curl --location 'http://localhost:3000/invitations/accept' \
--header 'Content-Type: application/json' \
--data '{
  "token": "<INVITE_TOKEN>",
  "firstName": "Priya",
  "lastName": "Verma",
  "password": "StrongPassword!2026"
}'
```

---

## 5. College Database Onboarding (`/tenants`)

### `POST /tenants/api/colleges`
Onboard a new college and enqueue database provisioning.
```bash
curl --location 'http://localhost:3000/tenants/api/colleges' \
--header 'Content-Type: application/json' \
--data '{
  "college_code": "MIT01",
  "name": "MIT Engineering",
  "slug": "mit-engineering",
  "official_domain": "mit.edu"
}'
```

### `GET /tenants/api/colleges/:collegeId/databases`
Get the provisioned database metadata for a college.
```bash
curl --location 'http://localhost:3000/tenants/api/colleges/<COLLEGE_UUID>/databases'
```

### `GET /tenants/api/provisioning-jobs/:jobId`
Check the status of a college provisioning job.
```bash
curl --location 'http://localhost:3000/tenants/api/provisioning-jobs/<JOB_UUID>'
```

---

## 6. Super-Admin Sign-In & Domain/SSO Config (`/super-admin/sign-in`)
> All routes require `Authorization: Bearer <SUPER_ADMIN_TOKEN>` (MFA-verified).

### Domains
```bash
# List all college domains
curl --location 'http://localhost:3000/super-admin/sign-in/domains' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

# Add a domain to a college
curl --location 'http://localhost:3000/super-admin/sign-in/domains' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "collegeId": "<COLLEGE_UUID>",
  "domain": "mit.edu",
  "domainType": "primary"
}'

# Verify a domain
curl --location --request POST 'http://localhost:3000/super-admin/sign-in/domains/<DOMAIN_UUID>/verify' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

# Revoke a domain
curl --location --request POST 'http://localhost:3000/super-admin/sign-in/domains/<DOMAIN_UUID>/revoke' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
```

### OIDC Providers & Policies
```bash
# List SSO providers & policies
curl --location 'http://localhost:3000/super-admin/sign-in/sso/providers' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

# Create Google / custom OIDC provider + policy
curl --location 'http://localhost:3000/super-admin/sign-in/sso/providers' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "collegeId": "<COLLEGE_UUID>",
  "providerCode": "google",
  "issuer": "https://accounts.google.com",
  "clientId": "<GOOGLE_CLIENT_ID>",
  "clientSecretRef": "env:GOOGLE_CLIENT_SECRET",
  "redirectUri": "http://localhost:3000/auth/sso/oidc/callback",
  "requireWorkspace": true,
  "allowPersonalGoogle": false,
  "allowJitRegistration": false,
  "requireMfa": false,
  "allowedDomainIds": ["<DOMAIN_UUID>"]
}'

# Update an SSO policy
curl --location --request PATCH 'http://localhost:3000/super-admin/sign-in/sso/policies/<POLICY_UUID>' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "allowPersonalGoogle": true,
  "requireWorkspace": false
}'

# Attach an allowed domain to a policy
curl --location 'http://localhost:3000/super-admin/sign-in/sso/policies/<POLICY_UUID>/domains' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{
  "domainId": "<DOMAIN_UUID>",
  "collegeId": "<COLLEGE_UUID>"
}'

# Detach an allowed domain from a policy
curl --location --request DELETE 'http://localhost:3000/super-admin/sign-in/sso/policies/<POLICY_UUID>/domains/<DOMAIN_UUID>' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
```

---

## 7. Super-Admin Auth & Platform Management (`/super-admin`)

### Super-Admin Auth & MFA
```bash
# 1. Login (returns pre-MFA token)
curl --location 'http://localhost:3000/super-admin/auth/login' \
--header 'Content-Type: application/json' \
--data-raw '{
  "email": "admin@careeros.local",
  "password": "AdminPassword!2026"
}'

# 2. Enroll MFA (if not enrolled yet)
curl --location --request POST 'http://localhost:3000/super-admin/auth/mfa/enroll' \
--header 'Authorization: Bearer <PRE_MFA_TOKEN>'

# 3. Verify MFA (returns upgraded MFA-verified token)
curl --location 'http://localhost:3000/super-admin/auth/mfa/verify' \
--header 'Authorization: Bearer <PRE_MFA_TOKEN>' \
--header 'Content-Type: application/json' \
--data '{ "code": "123456" }'

# 4. Me & Logout
curl --location 'http://localhost:3000/super-admin/auth/me' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location --request POST 'http://localhost:3000/super-admin/auth/logout' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
```

### Overview, Colleges & Onboarding
```bash
curl --location 'http://localhost:3000/super-admin/overview' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/colleges?search=mit&status=active' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/colleges/<COLLEGE_UUID>' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request PATCH 'http://localhost:3000/super-admin/colleges/<COLLEGE_UUID>/status' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' \
--data '{ "status": "suspended" }'

curl --location 'http://localhost:3000/super-admin/onboarding-requests' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/onboarding-requests' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' \
--data-raw '{ "collegeName": "MIT", "collegeCode": "MIT01", "officialDomain": "mit.edu", "requesterEmail": "dean@mit.edu" }'
curl --location --request POST 'http://localhost:3000/super-admin/onboarding-requests/<COLLEGE_UUID>/approve' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/onboarding-requests/<COLLEGE_UUID>/reject' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' --data '{ "reason": "Incomplete docs" }'
```

### Infrastructure (Clusters, Databases, Jobs, Outbox)
```bash
curl --location 'http://localhost:3000/super-admin/clusters' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/clusters' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' \
--data '{ "name": "local-pg-1", "cloudProvider": "local", "region": "local", "host": "localhost", "port": 5432, "maxTenants": 50 }'
curl --location --request PATCH 'http://localhost:3000/super-admin/clusters/<CLUSTER_UUID>/status' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' --data '{ "status": "draining" }'

curl --location 'http://localhost:3000/super-admin/databases' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/databases/<COLLEGE_UUID>/migrate' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/provisioning-jobs?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/provisioning-jobs/<JOB_UUID>' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/provisioning-jobs/<JOB_UUID>/retry' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/outbox?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/outbox/replay' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/outbox/<EVENT_UUID>/replay' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
```

### People, Team & RBAC
```bash
curl --location 'http://localhost:3000/super-admin/identities?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/identities/lookup?email=user%40mit.edu' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request PATCH 'http://localhost:3000/super-admin/identities/<IDENTITY_UUID>/status' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' --data '{ "status": "suspended" }'

curl --location 'http://localhost:3000/super-admin/team' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/team' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' \
--data-raw '{ "email": "ops@careeros.local", "displayName": "Ops Admin", "password": "StrongPassword!2026", "roleCode": "platform_owner" }'
curl --location --request PATCH 'http://localhost:3000/super-admin/team/<IDENTITY_UUID>/status' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' --data '{ "status": "disabled" }'

curl --location 'http://localhost:3000/super-admin/roles' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/permissions' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/team/<IDENTITY_UUID>/roles' \
--header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>' --header 'Content-Type: application/json' --data '{ "roleCode": "platform_owner" }'
```

### Security, Audit Logs, Support Grants & AI Pricing
```bash
curl --location 'http://localhost:3000/super-admin/sessions' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/sessions/<SESSION_UUID>/revoke' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/team/<IDENTITY_UUID>/sessions/revoke-all' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/invitations' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/challenges?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/oauth-attempts?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/audit-logs?limit=50' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location 'http://localhost:3000/super-admin/audit-logs/export' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/support-grants' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/support-grants/<GRANT_UUID>/approve' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/support-grants/<GRANT_UUID>/revoke' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'

curl --location 'http://localhost:3000/super-admin/ai-pricing' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
curl --location --request POST 'http://localhost:3000/super-admin/ai-pricing/<PRICING_UUID>/retire' --header 'Authorization: Bearer <SUPER_ADMIN_TOKEN>'
```
