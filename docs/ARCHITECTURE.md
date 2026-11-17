# CareerOS architecture

## Multi-tenancy
Shared database, shared schema, row-level tenant isolation.

* `College` is the tenant. `User.collegeId` is set for Student, TPO, Alumni; null for Recruiter and Super Admin.
* The college id comes from the **verified JWT + DB lookup** (`middleware/auth.ts`), never from request input.
* Every college-scoped query builds its `where` from `tenantId(req)`. Denormalised `collegeId` columns exist on `Application` so TPO queries stay index-only and cannot leak across tenants.
* Recruiters cross tenants only through `OpportunityTarget`; a college sees a recruiter posting only after its TPO approves it (`approval = VERIFIED`).
* Object-storage keys are namespaced `colleges/<collegeId>/...`.

## Roles & permissions
| Role | Scope |
|---|---|
| STUDENT | Own profile; opportunities visible to own college; own applications |
| TPO | Everything inside own college; approves recruiters, students, alumni, off-campus links |
| RECRUITER | Own company's postings, applicants from any college that received the posting, candidate search limited to approving colleges |
| ALUMNI | Own profile, mentorship, referrals, own-college directory |
| SUPER_ADMIN | Platform-wide: tenants, users, plans, audit logs, moderation |

Enforcement is layered: `authenticate` (valid session + active user + active college) → `requireRole` → resource-level checks (`canManage`, `tenantId`).

## Opportunities
`Opportunity` is one normalised table for jobs and internships (`type`) across on/off-campus (`mode`).
Student visibility (`opportunities/access.ts`): own college's published rows, recruiter rows approved for that college, or public off-campus rows.
Student-submitted off-campus links start as `PENDING_VERIFICATION` and are only visible after TPO approval.

## Auth
Short-lived access JWT and rotating opaque refresh token, both HTTP-only `SameSite=Lax` cookies. Refresh tokens are stored as SHA-256 hashes and revoked on rotation, logout, password change and suspension. State-changing requests require `X-Requested-With: careeros` (CSRF defence).

## AI
`services/ai/provider.ts` defines `AIProvider`. `OllamaProvider` is the first implementation; add another class and switch on `AI_PROVIDER` in `aiService.ts`. All AI output is validated with Zod. When the provider is down the API returns `503 AI_UNAVAILABLE` and the UI shows a banner; no other feature depends on it.
