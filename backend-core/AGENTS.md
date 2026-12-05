# AGENTS.md: Multi-Tenant Database Provisioning on GKE

Read this file fully before making any change. It is the source of truth for decisions already made, hard constraints, and what remains open. If a task conflicts with this file, stop and ask the human instead of working around it.

---

## 1. Goal

An admin panel creates tenants. Each tenant gets its **own PostgreSQL database and role**, allocated automatically when the backend API `POST /tenants` is called. Security is the top priority ("utmost security"), above cost and convenience.

## 2. Decisions already made (do not re-litigate)

| Area | Decision |
|---|---|
| Cloud | **GCP**. Kubernetes on **GKE Autopilot** (private cluster). Not AWS or EKS. |
| Database | **Cloud SQL for PostgreSQL 16**, managed. Not in-cluster Postgres. |
| Isolation model | **One shared hardened Cloud SQL instance, one database + one role per tenant.** Dedicated instances per tenant are a possible future premium tier; design the catalog so it is not blocked (`db_host` column per tenant). |
| IaC split | **Terraform** builds the platform once (no per-tenant resources). A **provisioner worker** creates tenant DBs at runtime. Never run `terraform apply` per tenant. |
| Architecture | **Control plane / data plane split.** The public API only enqueues. A separate provisioner holds the creation rights. |
| Queue | Pub/Sub topic `tenant-provision-requests`. |
| Secrets | **Secret Manager**, one secret per tenant named `tenant-<tenant_id>-db`. Never env vars, Git, logs, or Terraform state. |
| Auth to GCP | **Workload Identity only.** No service account keys, ever. |
| Provisioner DB auth | Cloud SQL **IAM database authentication** (no password). |

## 3. Open decisions (ask the human; do not assume)

1. **GCP region.** Cloud SQL, KMS, and GKE must all be in the same region (candidates: `asia-south1` Mumbai, `asia-south2` Delhi). Use `var.region`; do not hardcode.
2. **Isolation tiers.** Confirm whether any tenant needs a dedicated instance or per-tenant KMS key.
3. **Expected tenant count** in year 1 (affects instance sizing, connection pooling, migration strategy).
4. **Application language and framework** for the API and provisioner (examples so far are Python: `psycopg2`, `google-cloud-secret-manager`).
5. **Migration tool** for tenant schemas (Alembic, Flyway, golang-migrate, etc.).

## 4. Architecture

```
Admin panel (SSO + MFA)
   -> API (ns: app, KSA: api -> GSA: tenant-api)
        validates, authorizes, inserts catalog row (status=requested),
        publishes to Pub/Sub, returns 202 + tenant_id
   -> Pub/Sub: tenant-provision-requests
   -> Provisioner (ns: provisioning, KSA: provisioner -> GSA: tenant-provisioner)
        1. check tenant status == requested (idempotency)
        2. create role + database in Cloud SQL
        3. generate password, store in Secret Manager (tenant-<id>-db)
        4. run schema migrations on the new DB
        5. set status = ready (or failed + reason)
```

Compromise reasoning to preserve: if the API is compromised, the attacker can only publish messages. They cannot create DBs, create secrets, or reach the DB admin path.

## 5. Platform (Terraform) specification

Terraform lives in `infra/`. It is applied rarely, through reviewed PRs. Remote state in GCS (versioned, CMEK, no public access, uniform bucket-level access).

**Files:** `main.tf` (providers, APIs), `network.tf`, `kms.tf`, `sql.tf`, `gke.tf`, `iam.tf`, `backend.tf`.

**APIs enabled:** container, sqladmin, servicenetworking, secretmanager, cloudkms, pubsub, compute.

**Network:** custom VPC (no auto subnets); GKE subnet with secondary ranges `pods` (10.20.0.0/16) and `services` (10.30.0.0/20), primary 10.10.0.0/20, `private_ip_google_access = true`; reserved `/20` VPC peering range for Cloud SQL private services access; Cloud Router + Cloud NAT for private node egress.

**KMS:** key ring in the same region as Cloud SQL; key `cloudsql-key` with 90-day rotation and `prevent_destroy`; grant `roles/cloudkms.cryptoKeyEncrypterDecrypter` to the Cloud SQL service identity.

**Cloud SQL (`tenants-pg`):**
- `POSTGRES_16`, CMEK (`encryption_key_name`), `deletion_protection = true` and `deletion_protection_enabled = true`
- `ipv4_enabled = false`, private network only, `ssl_mode = "ENCRYPTED_ONLY"`
- `availability_type = REGIONAL` in prod (ZONAL in dev), disk autoresize
- Backups enabled, PITR on, 14 retained backups
- Flags: `cloudsql.iam_authentication=on`, `log_connections=on`, `log_disconnections=on`, `cloudsql.enable_pgaudit=on`, `pgaudit.log=ddl,role`
- Query Insights on
- Do not manage the `postgres` password in Terraform (it would land in state). Set it manually once, store it in Secret Manager as **break-glass only**.

**GKE (`tenant-gke`):** Autopilot, private nodes, `master_authorized_networks_config` restricted to admin/VPN CIDR (never `0.0.0.0/0`), REGULAR release channel, `deletion_protection = true`. Keep the cluster on a standard-support Kubernetes version (extended support costs 6x on EKS-style billing models; stay current anyway).

**Identities (GSAs):**
- `tenant-provisioner`: `roles/cloudsql.client`, `roles/cloudsql.instanceUser`, `roles/secretmanager.secretCreator` and `roles/secretmanager.secretVersionAdder`, **both with an IAM condition restricting to secret names starting with `tenant-`**. Workload Identity bound to KSA `provisioning/provisioner`. Registered as a `CLOUD_IAM_SERVICE_ACCOUNT` Cloud SQL user.
- `tenant-api`: `roles/pubsub.publisher` on the provision topic only. Workload Identity bound to KSA `app/api`. **No Cloud SQL, no Secret Manager creation rights.**

**One-time manual bootstrap (after first apply):** connect as `postgres` via Cloud SQL Auth Proxy and run
`ALTER ROLE "tenant-provisioner@<project>.iam" CREATEDB CREATEROLE;`
Verify it is **not** a superuser and has no replication privilege.

## 6. Data model: `tenants` catalog

Lives in a separate control-plane database (not in any tenant DB).

```
tenant_id   (server-generated, ^[a-z0-9]{8,32}$)
status      requested | provisioning | ready | failed | suspended | deleting | deleted
db_host
db_name     t_<tenant_id>
db_role     r_<tenant_id>
secret_ref  tenant-<tenant_id>-db
failure_reason
created_by  (admin identity, for audit)
created_at / updated_at
```

The catalog is the source of truth for retries, UI progress, and audit.

## 7. Provisioner rules

- Never connect as `postgres`/superuser. Use the limited IAM identity only.
- **Idempotent at every step.** Check role exists, check database exists, check secret exists, and re-running must be safe. Only proceed from the expected status.
- Build identifiers with the driver's identifier API (`psycopg2.sql.Identifier`). Never string-format identifiers.
- Validate `tenant_id` against `^[a-z0-9]{8,32}$`. It is generated server-side; never derived from user-supplied names.
- Role created with `LOGIN`, strong random password (`secrets.token_urlsafe(32)`), `CONNECTION LIMIT` set (e.g. 20).
- Database `OWNER` is the tenant role; `REVOKE ALL ON DATABASE ... FROM PUBLIC`. A tenant role must be able to connect only to its own database.
- Connect to the DB with TLS verification (`sslmode=verify-full` or the Cloud SQL connector).
- Store credentials only in Secret Manager, encrypted. Never log secrets, passwords, or full DSNs.
- On failure: set `status=failed` with a reason, no secrets in the reason. Make retry safe.

## 8. API rules

`POST /tenants` does exactly four things: authenticate/authorize, validate input, insert a catalog row with `status=requested`, publish to Pub/Sub. It returns `202 Accepted` with `tenant_id` and completes in milliseconds. It must **not** call Cloud SQL admin paths or create secrets. Add rate limiting and quotas on tenant creation. Admin panel access requires SSO + MFA + role-based permissions + audit trail.

## 9. Tenant routing (runtime)

Per request: resolve `tenant_id` -> catalog -> fetch credentials from Secret Manager (short cache) -> per-tenant connection pool. At scale, add PgBouncer. Long-term goal: move tenant access to IAM DB auth to eliminate long-lived passwords.

## 10. Kubernetes requirements

- Namespaces: `provisioning` (provisioner), `app` (API and application).
- KSAs: `provisioning/provisioner`, `app/api`, annotated for Workload Identity to the matching GSAs.
- **NetworkPolicy** for the provisioner: egress only to Cloud SQL private IP, Secret Manager/Pub/Sub endpoints, and DNS. Default-deny otherwise.
- Minimal RBAC. No cluster-admin for workloads. Run containers as non-root, read-only root filesystem, drop all capabilities, resource limits set.
- No secrets in Kubernetes manifests or env vars.

## 11. Non-negotiable security rules

- No service account keys. No static credentials. No public IPs on the database.
- No `0.0.0.0/0` in any firewall rule or authorized network.
- No secrets in Git, logs, env vars, Terraform state, or error messages.
- Least privilege: when adding an IAM role, justify it, scope it with conditions or resource-level bindings, and never use `roles/owner`, `roles/editor`, or project-wide admin roles for workloads.
- The API identity must never gain DB or secret-creation rights.
- All changes to `infra/` go through plan review. Run `checkov -d infra/` (or `tfsec`) in CI and fix findings rather than suppressing them.
- Cross-tenant isolation must be tested explicitly: tenant A's role must fail to connect to tenant B's database.

## 12. Lifecycle (to be designed; do not skip)

- **Migrations:** a runner that applies schema changes across all tenant DBs, tracks per-tenant success/failure, and is safe to retry.
- **Backups/restore:** Cloud SQL PITR covers the whole instance; per-tenant restore is harder on a shared instance. Define and test the procedure (e.g., clone to a new instance and extract one DB).
- **Offboarding:** suspend -> snapshot/export -> delayed delete, with approval.
- **Credential rotation:** automated, scheduled.

## 13. Cost guidance (keep in mind, security still wins)

- GKE and EKS control plane fees are the same ($0.10/cluster/hour). GKE's free credit covers one zonal or Autopilot cluster per billing account.
- Biggest cost levers: shared vs per-tenant instances, HA (REGIONAL roughly doubles DB cost; use ZONAL in dev/staging), number of clusters (use namespaces, not a cluster per environment), node efficiency, and egress. Start small, then add committed-use discounts once stable.
- Prices change; verify with the Google Cloud Pricing Calculator before committing.

## 14. Status and build order

**Done (specified, not yet applied):** Step 3, platform Terraform design (network, KMS, Cloud SQL, GKE Autopilot, identities).

**Remaining, in this order:**
1. Resolve open decisions in section 3.
2. Apply platform Terraform, do the DB bootstrap, and set the break-glass `postgres` password.
3. Create the `tenants` catalog table.
4. Build the **provisioner** and run it by hand from the CLI first.
5. Wire the Pub/Sub queue.
6. Build the `POST /tenants` API endpoint.
7. Implement tenant routing in the application.
8. Build lifecycle tooling (migrations, backup/restore, offboarding, rotation).
9. Security review, including the cross-tenant isolation test.

## 15. How agents should work in this repo

- Treat section 2 and section 11 as fixed unless the human explicitly changes them.
- Do not invent answers to section 3. Ask.
- Prefer small, reviewable changes. Show `terraform plan` output before any apply; never apply without explicit human approval.
- When unsure about a permission, network path, or secret handling, choose the more restrictive option and flag it.
- Update this file when a decision is made or a step is completed.