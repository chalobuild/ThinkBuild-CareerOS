# CareerOS Kysely database

29 platform tables; 68 tenant tables. Copy these four TypeScript files together to your backend (for example `src/db/schema/`). Install `kysely` and your PostgreSQL driver (`pg`).

```ts
import type { Kysely, Selectable, Insertable } from 'kysely';
import type { PlatformDatabase, TenantDatabase, UsersTable } from './database';
import {
  createTenantDatabaseConnection,
  platformDb,
} from './config/database';

type User = Selectable<UsersTable>;
type NewUser = Insertable<UsersTable>;
const typedPlatformDb: Kysely<PlatformDatabase> = platformDb;

// Resolve this URL from the platform's college_databases registry/secrets store.
const tenantDb: Kysely<TenantDatabase> =
  createTenantDatabaseConnection(tenantConnectionString);
```

Set `PLATFORM_DATABASE_URL` for the shared control-plane database. For backwards
compatibility, `DATABASE_URL` is used when `PLATFORM_DATABASE_URL` is unset.
`createTenantDatabaseConnection` takes the connection string for one college's
database; reuse/cache that Kysely instance per tenant instead of creating one
for every request. Call `destroy()` on tenant instances when retiring them and
on `platformDb` during application shutdown so their PostgreSQL pools close.
Configure `DB_POOL_MIN`, `DB_POOL_MAX`, `DB_IDLE_TIMEOUT`, and
`DB_CONNECTION_TIMEOUT` to tune each pool.

The database folder contains TypeScript types, not schema migrations. These
connections do not create tables; add and run independently versioned platform
and tenant migrations before using the models.

## Platform colleges CRUD

The first platform CRUD service is in `app/modules/colleges/colleges.service.ts`.
It supports create, get-by-ID, paginated list, update, and soft delete. It
validates inputs and keeps deleted colleges out of normal reads.

```ts
import { platformDb } from "../config/database";
import { createCollegesService } from "../modules/colleges/colleges.service";

const colleges = createCollegesService(platformDb);
const college = await colleges.create({
  college_code: "north-campus",
  name: "North Campus",
  slug: "north-campus",
});
```

Run the platform migrations against the database configured by
`PLATFORM_DATABASE_URL` (or the legacy `DATABASE_URL`) from `backend-core`:

```sh
npm run db:migrate:platform
```

The initial migration creates the platform `colleges` table and unique
constraints for `college_code` and `slug`. It does not create tenant tables or
seed college records.

## Identity tenant CRUD

`app/modules/identityTenants/identityTenants.service.ts` provides create,
get-by-ID, filtered/paginated list, update, and revoke operations for the
platform's identity-to-college routing records:

```ts
import { platformDb } from "../config/database";
import { createIdentityTenantsService } from "../modules/identityTenants/identityTenants.service";

const memberships = createIdentityTenantsService(platformDb);
const membership = await memberships.create({
  identity_id: identityId,
  college_id: collegeId,
  tenant_user_id: tenantUserId,
});
```

Calling `delete(id)` revokes the membership rather than physically deleting
the routing record. Updates and revocations increment `membership_version`
inside a row-locked transaction; authorization/session code should recheck the
current membership and version before granting tenant access. The migrations
add the prerequisite `identities` table and create foreign keys to both
`identities` and `colleges`; `tenant_user_id` remains a logical reference to
the user in that college's tenant database.

## College database registry CRUD

`app/modules/collegeDatabase/collegeDatabase.service.ts` manages tenant
database registry entries in the platform database. It supports create,
get-by-ID, filtered/paginated list, update, and decommission. Credential values
must remain in a secrets manager; this table and service store only the
`credentials_secret_ref`.

The migrations create the required `database_clusters` table and
`college_databases` table, including their college/cluster foreign keys,
database-name uniqueness per cluster, and lookup indexes. Apply them with
`npm run db:migrate:platform`.

Migration `006_support_college_onboarding` adds the `official_domain` column
required by the onboarding endpoint and creates its `tenant_provisioning_jobs`
and `platform_outbox` tables.

## Platform services

`app/modules/platform/platform.services.ts` exports
`createPlatformServices(db)`, a typed registry for all 29 `PlatformDatabase`
tables. Existing college, college-database, and identity-tenant services are
reused. Tables with simple UUID primary keys have validated field allowlists
for inserts and updates; the two composite-key relationship tables expose
create/list/delete operations.

Security-sensitive records use restricted update allowlists: credential
material cannot be replaced through update, sessions and token records support
revocation/consumption fields only, and `auth_audit_logs` is append/read-only.
These are internal data-access services; authorize callers before use and
never expose stored hashes, HMACs, or secret references in API responses.

The current platform migrations cover the core identity, college database, and
onboarding tables, but not every table in `PlatformDatabase`. Add migrations
for the remaining platform tables before using their services against a
database.

## Google SSO tenant discovery

- `college_domains`: verified institutional email and Google Workspace domains.
- `auth_providers`, `college_sso_policies`, `college_sso_allowed_domains`: global/shared Google OAuth clients or tenant-specific clients and policies.
- `oauth_login_attempts`: short-lived, single-use browser-bound OAuth state, nonce and PKCE metadata. Keep the verifier protected and verify the callback before trusting claims.
- `identity_providers`: stable verified OIDC issuer + subject mapping; `identity_identifiers`: normalized email keyed-HMAC lookup (key/version stored separately from the database).
- `identity_tenants`: global identity to college and local `users.id` routing index. Actual users and roles remain in the tenant DB; platform administrators have their own `platform_users` records.
- A shared OAuth client enables login-first discovery. A tenant-specific client requires resolving the tenant before the OAuth redirect (e.g. college code or email hint). Email hints are untrusted until verification.
- After verifying Google signature, issuer, audience/authorized party, expiry, nonce, state and PKCE, use the stable subject for established account lookup. Use verified Workspace `hd` and the email lookup only to locate candidate colleges, never to grant membership or auto-link accounts. Require existing authorized membership or independently verified onboarding. Multiple colleges require a selection. Recheck the local user, identity, tenant policy, roles and scopes before issuing a tenant-bound session.
- Provision or update the routing index using idempotent workflows/outbox events; fail closed for missing, stale or suspended membership. Use HMAC key rotation with versioned lookup and secure secrets.

## Type mapping and limitations

- PostgreSQL `bigint` and `numeric` select as strings with default node-postgres parsers; timestamp columns select as `Date`. Set the date-only parser (OID 1082) to return strings; pgvector is represented as text unless you configure a different parser.
- Explicitly `JSON.stringify` JSON/JSONB values on writes (particularly arrays). Use a pgvector serializer for embeddings.
- `Generated` and generated timestamp/JSON helpers assume actual database defaults. `updated_at` must be maintained by your application or database trigger.
- These are database type declarations, not migrations. Kysely types do not enforce foreign keys, unique constraints, cross-database consistency, authorization, retention or defaults at runtime. Use independently versioned migrations for each college; Kysely's migration bookkeeping tables are intentionally omitted.
- Status and extensible code fields generally use `string` pending final domain enums. Student intelligence and assessment models are foundational, not a complete placement/assessment delivery product. AI runs must be authorized on behalf of the user; context caches and vector search must be scope filtered.
- The table/column names were compared against the generated SQL draft. TypeScript declarations were syntax-checked using a local Kysely type shim, not the installed production Kysely package. No live database or OAuth integration test was performed.
