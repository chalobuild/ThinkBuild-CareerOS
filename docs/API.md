# API reference

Base URL `/api`. JSON in/out. Cookies carry the session. Mutating requests need header `X-Requested-With: careeros`.
Errors: `{ "error": { "code", "message", "fields?" } }` (422 for validation with per-field messages).
Paginated lists: `?page&pageSize&q` → `{ data, meta: { page, pageSize, total, totalPages } }`.

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | /auth/register/student | collegeCode, enrollmentNo, graduationYear, departmentId? |
| POST | /auth/register/recruiter | creates company, account starts PENDING |
| POST | /auth/register/alumni | account starts PENDING until TPO verifies |
| POST | /auth/login · /auth/refresh · /auth/logout | |
| GET | /auth/me | current user + college/company |
| POST | /auth/change-password | revokes all refresh tokens |

## Public
GET /public/colleges: verified colleges + departments (sign-up form)

## Student (role STUDENT)
GET/PATCH /students/me · PUT /students/me/skills · POST/DELETE /students/me/certifications
POST /students/me/resumes (multipart `file`, PDF/DOCX ≤5 MB) · PATCH /students/me/resumes/:id/primary · DELETE /students/me/resumes/:id
GET /students/me/dashboard · GET /students/me/eligibility/:opportunityId
GET /resumes/:id/file: owner, same-college TPO, or recruiter with an application

## Opportunities
GET /opportunities (role-aware; student results include `eligibility` and `myApplication`) · GET /opportunities/:id
POST /opportunities (TPO, Recruiter) · PATCH /opportunities/:id · POST /opportunities/:id/close
POST /opportunities/submit/off-campus (Student) · PATCH /opportunities/:id/verify (TPO)
PATCH /opportunities/:id/targets/respond (TPO approves/declines a recruiter posting for their college)

## Applications
POST /opportunities/:id/apply (Student) · GET /applications/mine · POST /applications/:id/withdraw
PATCH /applications/:id/self-report (Student, off-campus only)
GET /opportunities/:id/applications (TPO, Recruiter; filters status, minCgpa, skill, departmentId)
PATCH /applications/:id/status · POST /applications/bulk-status · POST /applications/:id/interviews (TPO, Recruiter)

## TPO (role TPO)
GET /tpo/students · GET /tpo/students/:id · PATCH /tpo/students/:id/verify · POST /tpo/students/verify-bulk · PATCH /tpo/students/:id/placement
POST /tpo/students/import (CSV) · GET /tpo/students/export/csv
GET/PATCH /tpo/settings · PATCH /tpo/students/:id/department
GET/POST /tpo/departments · GET /tpo/alumni · PATCH /tpo/alumni/:id/verify · GET /tpo/companies · GET /tpo/off-campus/reported
GET /analytics/tpo: placement %, highest/average/median package, department report, funnel

## Drives, announcements, resources
GET /drives (TPO, Student) · POST/PATCH/DELETE /drives (TPO)
GET /announcements · POST/DELETE /announcements (TPO)
GET /resources · POST/DELETE /resources (TPO)

## Recruiter
GET/PATCH /recruiter/company · GET /recruiter/colleges · GET /recruiter/dashboard · GET /recruiter/candidates · POST /recruiter/messages

## Alumni
GET/PATCH /alumni/me · GET /alumni/directory · POST /alumni/mentorship · GET /alumni/mentorship/mine|incoming · PATCH /alumni/mentorship/:id
GET/POST /alumni/referrals · PATCH /alumni/referrals/:id/close

## Community
GET/POST /community/posts · GET/DELETE /community/posts/:id · POST /community/posts/:id/comments · POST /community/posts/:id/bookmark
POST /community/reports · GET /community/moderation/reports · PATCH /community/moderation/reports/:id (TPO, Super Admin)

## AI (Student; rate-limited 10/min)
GET /ai/status · POST /ai/resume-analysis · /ai/jd-match · /ai/skill-gap · /ai/career-guidance · /ai/interview-prep · /ai/job-recommendations · /ai/chat

## Events (Student, Alumni, TPO)
GET /events · POST /events (TPO, verified Alumni) · POST /events/:id/rsvp (toggle) · DELETE /events/:id

## Notifications
GET /notifications · POST /notifications/read-all · PATCH /notifications/:id/read

## Super Admin (role SUPER_ADMIN)
GET /admin/stats · GET/POST /admin/colleges · PATCH /admin/colleges/:id/status · PUT /admin/colleges/:id/subscription · POST /admin/colleges/:id/payments
GET /admin/users · PATCH /admin/users/:id/status · GET/POST /admin/plans · GET /admin/payments · GET /admin/audit-logs · POST /admin/announcements
GET /admin/permissions (RBAC matrix) · GET/PUT /admin/settings (maintenance mode, sign-up switches)
