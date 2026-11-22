# CareerOS

Campus-to-career operating system by ThinkBuild. Multi-tenant SaaS for students, colleges (TPOs), recruiters, alumni and platform admins.

**Stack:** React + TypeScript + Vite + Tailwind + TanStack Query + Zustand · Node + Express + TypeScript + Prisma · PostgreSQL (Neon) · Ollama · S3/R2 · Resend · Redis · Docker
 
**Mobile:** React Native + Expo + Expo Router

## Quick start (local)

```bash
# 1. Infra
docker compose up -d postgres redis            # add: --profile ai   for Ollama

# 2. Server
cd server
cp .env.example .env                           # set JWT secrets; for local Docker DB use:
#   DATABASE_URL=postgresql://careeros:careeros@localhost:5432/careeros
#   DIRECT_URL=postgresql://careeros:careeros@localhost:5432/careeros
npm install
npx prisma migrate dev --name init             # creates the first migration + tables. COMMIT server/prisma/migrations afterwards
npm run seed                                   # demo college, users, opportunities
npm run dev                                    # http://localhost:4000

# 3. Client
cd ../client && cp .env.example .env && npm install && npm run dev   # http://localhost:5173

# 4. Mobile app
cd ../mobile && cp .env.example .env.local && npm install && npm start
```

Demo logins (password `Careeros@123`): `admin@careeros.dev`, `tpo@demo-iet.edu`, `student1@demo-iet.edu`, `recruiter@acme.dev`, `alumni@demo-iet.edu`. College code for sign-up: `demo-iet`.

**Neon:** use the pooled connection string for `DATABASE_URL` and the direct one for `DIRECT_URL`.
**AI (optional):** `ollama pull llama3.1:8b`. The app works fully without it.
**Tests:** `cd server && npm test` runs 35 tests (auth, CSRF, validation, RBAC for every role, tenant isolation, eligibility, uploads). They mock the database, so they need no Postgres.
**CI:** `.github/workflows/ci.yml` runs migrations, typecheck, tests and seed against Postgres, and builds the client.
**Redis:** used as a read-through cache (analytics, public college list). If `REDIS_URL` is unset or Redis is down the API falls back to an in-memory cache.

## Feature map
| Area | Where |
|---|---|
| Student: profile, skills, certifications, resumes, AI resume review, eligibility, apply & track, drives, learning, community, mentors, referrals, events | `client/src/dashboards/student`, `pages/*` |
| TPO: analytics, student verify/import/export, placement drives, on/off-campus management, applicant shortlisting, announcements, resources, alumni verification, moderation, college settings | `dashboards/tpo`, `pages/OpportunityManagement.tsx`, `pages/ExtraPages.tsx` |
| Recruiter: company profile, postings across colleges, applicants, interviews, skill search, messaging | `dashboards/recruiter` |
| Alumni: profile, mentorship, referrals, directory, events | `dashboards/alumni` |
| Super Admin: stats, college onboarding/verification, billing & payments, users, roles matrix, system config, audit logs, announcements, moderation | `dashboards/admin` |

## Layout
```
client/src  components/{ui,layout}  dashboards/{student,tpo,recruiter,alumni,admin}  pages  hooks  lib  store
mobile/app  Expo Router screens
server/src  config  middleware  modules/<feature>/*.routes.ts  routes  services/{ai,storage,mail}  utils
server/prisma  schema.prisma  seed.ts
docs        ARCHITECTURE.md  API.md
```

## Docs
[Architecture & security model](docs/ARCHITECTURE.md) · [API reference](docs/API.md)

## Production checklist
- Strong unique `JWT_*_SECRET`s; `NODE_ENV=production` (secure cookies); serve client and API on the same site (nginx config included) or set `COOKIE_DOMAIN`.
- Configure R2/S3 and Resend; otherwise files go to `server/uploads` and emails are logged.
- Run `prisma migrate deploy` on release (the server image does this on start).
- Put the API behind HTTPS and a reverse proxy (`trust proxy` is enabled for one hop).
