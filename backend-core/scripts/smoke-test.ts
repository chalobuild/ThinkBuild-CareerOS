import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { Pool } from "pg";
import { config } from "../app/config/config";
import { platformDb } from "../app/config/database";
import { createAdminByEmail } from "../app/modules/super-admin/auth/auth.service";
import { provisionLocalPostgresDatabase } from "../app/workers/provisioner.worker";

const BASE_URL = process.env.SMOKE_BASE_URL || `http://localhost:${config.PORT}`;
const RUN_ID = crypto.randomBytes(4).toString("hex");
const TEST_DOMAIN = `smoke-${RUN_ID}.edu`;
const TEST_ADMIN_EMAIL = `smoke-admin-${RUN_ID}@careeros.local`;
const TEST_ADMIN_PASSWORD = `SmokeTest!${RUN_ID}2026`;
const TEST_TPO_EMAIL = `tpo-${RUN_ID}@${TEST_DOMAIN}`;
const TEST_GMAIL_STUDENT = `student-${RUN_ID}@gmail.com`;
const TEST_DOMAIN_STUDENT = `student-${RUN_ID}@${TEST_DOMAIN}`;

const createdIds = {
  identityIds: [] as string[],
  collegeIds: [] as string[],
  clusterIds: [] as string[],
  providerIds: [] as string[],
  domainIds: [] as string[],
  tenantDbName: "" as string,
  tenantDbRole: "" as string,
  tenantSecretRef: "" as string,
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function generateTotp(base32Secret: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of base32Secret.replace(/=+$/, "").toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const pos = hmac[hmac.length - 1] & 0x0f;
  const otp =
    (((hmac[pos] & 0x7f) << 24) |
      ((hmac[pos + 1] & 0xff) << 16) |
      ((hmac[pos + 2] & 0xff) << 8) |
      (hmac[pos + 3] & 0xff)) %
    1_000_000;
  return String(otp).padStart(6, "0");
}

async function api<T = Record<string, unknown>>(
  method: string,
  route: string,
  options: {
    token?: string;
    body?: unknown;
    formData?: FormData;
    expectedStatus?: number;
  } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const res = await fetch(`${BASE_URL}${route}`, { method, headers, body });
  const text = await res.text();
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    data = { raw: text } as unknown as T;
  }

  const expected = options.expectedStatus ?? 200;
  if (res.status !== expected) {
    throw new Error(
      `${method} ${route} expected ${expected} but got ${res.status}: ${text}`
    );
  }
  return { status: res.status, data };
}

async function buildStudentExcelBuffer(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students");
  ws.addRow([
    "email",
    "first_name",
    "last_name",
    "enrollment_number",
    "degree",
    "graduation_year",
  ]);
  ws.addRow([
    TEST_DOMAIN_STUDENT,
    "Domain",
    "Student",
    `ENR-${RUN_ID}-1`,
    "B.Tech",
    2027,
  ]);
  ws.addRow([
    TEST_GMAIL_STUDENT,
    "Gmail",
    "Student",
    `ENR-${RUN_ID}-2`,
    "B.Tech",
    2027,
  ]);
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

async function cleanup() {
  console.log("\n[Cleanup] Removing smoke test data from local DB...");

  if (createdIds.collegeIds.length > 0) {
    const collegeSessions = await platformDb
      .selectFrom("auth_sessions as s")
      .innerJoin("identity_tenants as it", "it.id", "s.membership_id")
      .select("s.id")
      .where("it.college_id", "in", createdIds.collegeIds)
      .execute();
    const collegeSessionIds = collegeSessions.map((s) => s.id);
    if (collegeSessionIds.length > 0) {
      await platformDb
        .deleteFrom("refresh_tokens")
        .where("session_id", "in", collegeSessionIds)
        .execute();
      await platformDb
        .deleteFrom("auth_audit_logs")
        .where("session_id", "in", collegeSessionIds)
        .execute();
      await platformDb
        .deleteFrom("auth_sessions")
        .where("id", "in", collegeSessionIds)
        .execute();
    }

    await platformDb
      .deleteFrom("auth_audit_logs")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("oauth_login_attempts")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("college_sso_allowed_domains")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("college_sso_policies")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("invitations")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("identity_tenants")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("college_domains")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("college_databases")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
    await platformDb
      .deleteFrom("tenant_provisioning_jobs")
      .where("college_id", "in", createdIds.collegeIds)
      .execute();
  }

  if (createdIds.providerIds.length > 0) {
    await platformDb
      .deleteFrom("oauth_login_attempts")
      .where("provider_id", "in", createdIds.providerIds)
      .execute();
    await platformDb
      .deleteFrom("auth_providers")
      .where("id", "in", createdIds.providerIds)
      .execute();
  }

  // Also remove any identities created via bulk upload / invitations for this run
  const hmacs = [TEST_TPO_EMAIL, TEST_GMAIL_STUDENT, TEST_DOMAIN_STUDENT].map(
    (email) =>
      crypto
        .createHmac("sha256", config.HMAC_SECRET)
        .update(email.trim().toLowerCase())
        .digest("hex")
  );
  const extraIdentities = await platformDb
    .selectFrom("identity_identifiers")
    .select("identity_id")
    .where("lookup_hmac", "in", hmacs)
    .execute();
  for (const row of extraIdentities) {
    if (!createdIds.identityIds.includes(row.identity_id)) {
      createdIds.identityIds.push(row.identity_id);
    }
  }

  if (createdIds.identityIds.length > 0) {
    const sessions = await platformDb
      .selectFrom("auth_sessions")
      .select("id")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    const sessionIds = sessions.map((s) => s.id);

    if (sessionIds.length > 0) {
      await platformDb
        .deleteFrom("refresh_tokens")
        .where("session_id", "in", sessionIds)
        .execute();
    }
    await platformDb
      .deleteFrom("auth_audit_logs")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("auth_sessions")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("mfa_recovery_codes")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("mfa_methods")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("identity_providers")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("identity_credentials")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("identity_identifiers")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("platform_user_roles")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("platform_users")
      .where("identity_id", "in", createdIds.identityIds)
      .execute();
    await platformDb
      .deleteFrom("identities")
      .where("id", "in", createdIds.identityIds)
      .execute();
  }

  if (createdIds.collegeIds.length > 0) {
    await platformDb
      .deleteFrom("colleges")
      .where("id", "in", createdIds.collegeIds)
      .execute();
  }

  if (createdIds.clusterIds.length > 0) {
    await platformDb
      .deleteFrom("database_clusters")
      .where("id", "in", createdIds.clusterIds)
      .execute();
  }

  // Drop temporary local tenant Postgres DB & role if created
  if (createdIds.tenantDbName && config.LOCAL_PG_ADMIN_URL) {
    const adminPool = new Pool({ connectionString: config.LOCAL_PG_ADMIN_URL });
    try {
      await adminPool.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1`,
        [createdIds.tenantDbName]
      );
      await adminPool.query(`DROP DATABASE IF EXISTS "${createdIds.tenantDbName}"`);
      if (createdIds.tenantDbRole) {
        await adminPool.query(`DROP ROLE IF EXISTS "${createdIds.tenantDbRole}"`);
      }
    } finally {
      await adminPool.end();
    }
  }

  // Remove temporary local secret entry
  if (createdIds.tenantSecretRef) {
    try {
      const raw = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
      const store = JSON.parse(raw) as Record<string, unknown>;
      delete store[createdIds.tenantSecretRef];
      await fs.writeFile(
        config.LOCAL_SECRETS_FILE,
        JSON.stringify(store, null, 2),
        "utf8"
      );
    } catch {
      // Ignore if file missing
    }
  }

  await platformDb.destroy();
  console.log("[Cleanup] Done.");
}

async function run() {
  console.log(`[SmokeTest] Run ID=${RUN_ID} against ${BASE_URL}`);

  // 1. Seed Super Admin & test cluster + ready tenant DB
  const admin = await createAdminByEmail({
    email: TEST_ADMIN_EMAIL,
    displayName: "Smoke Admin",
    password: TEST_ADMIN_PASSWORD,
    roleCode: "platform_owner",
  });
  createdIds.identityIds.push(admin.identityId);
  console.log("1. Seeded Super Admin:", admin.email);

  const loginRes = await api<{ token: string }>("POST", "/super-admin/auth/login", {
    body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD },
  });
  const preMfaToken = loginRes.data.token;

  const enrollRes = await api<{ secret: string }>(
    "POST",
    "/super-admin/auth/mfa/enroll",
    { token: preMfaToken }
  );
  const totpCode = generateTotp(enrollRes.data.secret);

  const verifyRes = await api<{ token: string }>(
    "POST",
    "/super-admin/auth/mfa/verify",
    { token: preMfaToken, body: { code: totpCode } }
  );
  const adminToken = verifyRes.data.token;
  console.log("2. Super Admin login + MFA verified");

  await api("GET", "/super-admin/overview", { token: adminToken });
  console.log("3. GET /super-admin/overview OK");

  // 2. Provision a real local college + tenant DB so invitations & bulk upload work end-to-end
  const pgUrl = new URL(config.LOCAL_PG_ADMIN_URL!);
  const cluster = await platformDb
    .insertInto("database_clusters")
    .values({
      name: `smoke-cluster-${RUN_ID}`,
      cloud_provider: "local",
      region: "local",
      host: pgUrl.hostname,
      port: Number(pgUrl.port || 5432),
      max_tenants: 10,
      status: "active",
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  createdIds.clusterIds.push(cluster.id);

  const college = await platformDb
    .insertInto("colleges")
    .values({
      college_code: `SMK${RUN_ID.toUpperCase()}`,
      name: `Smoke College ${RUN_ID}`,
      slug: `smoke-${RUN_ID}`,
      official_domain: TEST_DOMAIN,
      status: "active",
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  createdIds.collegeIds.push(college.id);

  const dbName = `careeros_smoke_${RUN_ID}`;
  const dbRole = `careeros_smoke_role_${RUN_ID}`;
  const secretRef = `local-smoke-${RUN_ID}`;
  createdIds.tenantDbName = dbName;
  createdIds.tenantDbRole = dbRole;
  createdIds.tenantSecretRef = secretRef;

  await provisionLocalPostgresDatabase({
    host: cluster.host,
    port: cluster.port,
    databaseName: dbName,
    dbRole,
    secretRef,
  });

  await platformDb
    .insertInto("college_databases")
    .values({
      college_id: college.id,
      cluster_id: cluster.id,
      database_name: dbName,
      credentials_secret_ref: secretRef,
      target_schema_version: config.TARGET_TENANT_SCHEMA_VERSION,
      schema_version: config.TARGET_TENANT_SCHEMA_VERSION,
      migration_status: "completed",
      status: "ready",
      provisioned_at: new Date(),
    })
    .execute();
  console.log("4. Provisioned isolated smoke-test college DB:", dbName);

  // 3. Domain + Google OIDC Provider + Policy
  const addDomainRes = await api<{ domain: { id: string } }>(
    "POST",
    "/super-admin/sign-in/domains",
    {
      token: adminToken,
      body: { collegeId: college.id, domain: TEST_DOMAIN, domainType: "primary" },
    }
  );
  const domainId = addDomainRes.data.domain.id;
  createdIds.domainIds.push(domainId);

  await api("POST", `/super-admin/sign-in/domains/${domainId}/verify`, {
    token: adminToken,
  });
  console.log("5. Domain added & verified:", TEST_DOMAIN);

  const providerRes = await api<{
    provider: { id: string };
    policy: { id: string };
  }>("POST", "/super-admin/sign-in/sso/providers", {
    token: adminToken,
    body: {
      collegeId: college.id,
      providerCode: "google",
      issuer: "https://accounts.google.com",
      clientId: config.GOOGLE_CLIENT_ID || "smoke-google-client-id",
      clientSecretRef: "local:smoke-secret",
      redirectUri: config.GOOGLE_REDIRECT_URI,
      requireWorkspace: false,
      allowPersonalGoogle: true,
      allowJitRegistration: false,
      allowedDomainIds: [domainId],
    },
    expectedStatus: 201,
  });
  createdIds.providerIds.push(providerRes.data.provider.id);
  console.log("6. Google OIDC provider + policy created");

  // 4. Discovery & OIDC Start
  const discoverDomainRes = await api<{ resolutionType: string }>(
    "POST",
    "/auth/sso/discover",
    { body: { email: TEST_DOMAIN_STUDENT } }
  );
  assert(
    discoverDomainRes.data.resolutionType === "domain",
    "Expected domain resolution"
  );

  const oidcStartRes = await api<{ authorizationUrl: string }>(
    "GET",
    `/auth/sso/google/start?email=${encodeURIComponent(TEST_DOMAIN_STUDENT)}&mode=json`
  );
  assert(
    oidcStartRes.data.authorizationUrl.includes("accounts.google.com"),
    "Expected Google authorizationUrl"
  );
  console.log("7. /auth/sso/discover & /auth/sso/google/start OK");

  // 5. Invite & Accept a TPO user, then grant 'tpo' role in tenant DB
  const rawSecrets = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
  const dsn = (JSON.parse(rawSecrets) as Record<string, { dsn: string }>)[secretRef]
    .dsn;
  const tenantPool = new Pool({ connectionString: dsn });

  // Create TPO role & scope in tenant DB and invite TPO via platform
  const inviteRes = await api<{ inviteToken: string }>(
    "POST",
    "/invitations",
    {
      body: {
        collegeId: college.id,
        email: TEST_TPO_EMAIL,
        invitationType: "tpo",
      },
      expectedStatus: 401, // Verify unauthenticated create is blocked!
    }
  );
  void inviteRes;

  // Directly seed TPO invitation via service-equivalent or test accept after seeding TPO role
  const { createCollegeInvitation } = await import(
    "../app/modules/auth/invitations/invitations.service"
  );
  const tpoInvite = await createCollegeInvitation({
    collegeId: college.id,
    email: TEST_TPO_EMAIL,
    invitationType: "tpo",
  });

  const acceptRes = await api<{ tenantUserId: string }>(
    "POST",
    "/invitations/accept",
    {
      body: {
        token: tpoInvite.inviteToken,
        firstName: "Smoke",
        lastName: "TPO",
        password: "TpoPassword!2026",
      },
    }
  );

  // Assign 'tpo' role in tenant DB so TPO can call /students/bulk-upload
  const roleRes = await tenantPool.query(
    `INSERT INTO roles (name, code, is_system_role) VALUES ('TPO', 'tpo', true) RETURNING id`
  );
  const scopeRes = await tenantPool.query(
    `INSERT INTO authorization_scopes (scope_type) VALUES ('college') RETURNING id`
  );
  await tenantPool.query(
    `INSERT INTO user_role_assignments (user_id, role_id, scope_id, assignment_source) VALUES ($1, $2, $3, 'manual')`,
    [acceptRes.data.tenantUserId, roleRes.rows[0].id, scopeRes.rows[0].id]
  );
  await tenantPool.end();
  console.log("8. TPO invitation accepted & 'tpo' role assigned");

  // 6. TPO Password Login, Refresh, MFA, Bulk Excel Upload, Gmail Discovery
  const tpoLogin = await api<{ accessToken: string; refreshToken: string }>(
    "POST",
    "/auth/login",
    { body: { email: TEST_TPO_EMAIL, password: "TpoPassword!2026" } }
  );
  const tpoToken = tpoLogin.data.accessToken;

  const refreshRes = await api<{ accessToken: string; refreshToken: string }>(
    "POST",
    "/auth/refresh",
    { body: { refreshToken: tpoLogin.data.refreshToken } }
  );
  assert(Boolean(refreshRes.data.accessToken), "Refresh token rotation failed");

  const tpoMfaEnroll = await api<{ secret: string }>(
    "POST",
    "/auth/mfa/enroll",
    { token: tpoToken }
  );
  await api("POST", "/auth/mfa/verify", {
    token: tpoToken,
    body: { code: generateTotp(tpoMfaEnroll.data.secret) },
  });
  console.log("9. /auth/login, /auth/refresh, /auth/mfa/enroll & verify OK");

  const excelBuffer = await buildStudentExcelBuffer();
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(excelBuffer)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    path.basename("students.xlsx")
  );

  const bulkRes = await api<{ createdCount: number; failedCount: number }>(
    "POST",
    "/students/bulk-upload",
    { token: tpoToken, formData: form }
  );
  assert(
    bulkRes.data.createdCount === 2 && bulkRes.data.failedCount === 0,
    `Expected 2 created students, got ${JSON.stringify(bulkRes.data)}`
  );
  console.log("10. /students/bulk-upload (.xlsx) created 2 students OK");

  const gmailDiscover = await api<{ resolutionType: string }>(
    "POST",
    "/auth/sso/discover",
    { body: { email: TEST_GMAIL_STUDENT } }
  );
  assert(
    gmailDiscover.data.resolutionType === "directory",
    "Expected directory fallback for pre-created @gmail.com student"
  );
  console.log("11. @gmail.com directory fallback discovery OK");

  await api("POST", "/auth/logout", { token: tpoToken });
  await api("POST", "/super-admin/auth/logout", { token: adminToken });
  console.log("12. Logout OK — ALL SMOKE TESTS PASSED!");
}

run()
  .catch((err) => {
    console.error("\n[SmokeTest FAILED]", err);
    process.exitCode = 1;
  })
  .finally(cleanup);
