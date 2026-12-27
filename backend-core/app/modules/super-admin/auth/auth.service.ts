import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../../../config/config";
import { platformDb } from "../../../config/database";
import { computeEmailHmac, normalizeEmail } from "../../../utils/computeHmac.helper";

const JWT_SECRET = config.JWT_SECRET;
const HMAC_SECRET = config.HMAC_SECRET;
const BCRYPT_ROUNDS = config.BCRYPT_ROUNDS;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function base32Encode(buff: Buffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buff) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}

function verifyTotp(base32Secret: string, code: string, window = 1): boolean {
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

  for (let offset = -window; offset <= window; offset++) {
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter + offset));
    const hmac = crypto.createHmac("sha1", key).update(buf).digest();
    const pos = hmac[hmac.length - 1] & 0x0f;
    const otp =
      (((hmac[pos] & 0x7f) << 24) |
        ((hmac[pos + 1] & 0xff) << 16) |
        ((hmac[pos + 2] & 0xff) << 8) |
        (hmac[pos + 3] & 0xff)) %
      1_000_000;
    const expected = Buffer.from(String(otp).padStart(6, "0"), "utf8");
    const provided = Buffer.from(code.trim().padStart(6, "0"), "utf8");
    if (
      code.trim().length === 6 &&
      expected.length === provided.length &&
      crypto.timingSafeEqual(expected, provided)
    ) {
      return true;
    }
  }
  return false;
}

export const createAdminSchema = z.object({
  email: z.email(),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(12).max(128),
  roleCode: z.string().min(1).default("platform_owner"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(12),
});

export const mfaVerifySchema = z.object({
  code: z.string().trim().min(6).max(12),
});

export interface PlatformTokenClaims {
  sub: string;
  sid: string;
  ctx: string;
  mfa: boolean;
}

export async function createAdminByEmail(
  rawInput: z.input<typeof createAdminSchema>,
  createdByIdentityId: string | null = null
) {
  const input = createAdminSchema.parse(rawInput);
  const email = normalizeEmail(input.email);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const lookupHmac = computeEmailHmac(email);
  const [firstName, ...rest] = input.displayName.split(" ");
  const lastName = rest.join(" ") || "Admin";

  return platformDb.transaction().execute(async (tx) => {
    const existing = await tx
      .selectFrom("platform_users")
      .select("id")
      .where("email", "=", email)
      .executeTakeFirst();

    if (existing) throw new Error("A platform admin with this email already exists");

    const role = await tx
      .selectFrom("platform_roles")
      .select(["id", "code", "name"])
      .where("code", "=", input.roleCode)
      .where("status", "=", "active")
      .executeTakeFirst();

    if (!role) {
      throw new Error(`Platform role ${input.roleCode} not found or inactive`);
    }

    const identity = await tx
      .insertInto("identities")
      .values({
        first_name: firstName,
        last_name: lastName,
        avatar_url: "",
        status: "active",
      })
      .returning(["id", "status", "created_at"])
      .executeTakeFirstOrThrow();

    const platformUser = await tx
      .insertInto("platform_users")
      .values({
        identity_id: identity.id,
        display_name: input.displayName,
        email,
        status: "active",
      })
      .returning(["id", "identity_id", "display_name", "email", "status"])
      .executeTakeFirstOrThrow();

    await tx
      .insertInto("identity_identifiers")
      .values({
        identity_id: identity.id,
        identifier_type: "email",
        lookup_hmac: lookupHmac,
        hmac_key_version: 1,
        verified_at: new Date(),
        is_primary: true,
      })
      .execute();

    await tx
      .insertInto("identity_credentials")
      .values({
        identity_id: identity.id,
        credential_type: "password",
        credential_hash: passwordHash,
        algorithm: "bcrypt",
      })
      .execute();

    await tx
      .insertInto("platform_user_roles")
      .values({
        identity_id: identity.id,
        role_id: role.id,
        assigned_by: createdByIdentityId,
        status: "active",
      })
      .execute();

    return {
      id: platformUser.id,
      identityId: identity.id,
      displayName: platformUser.display_name,
      email: platformUser.email,
      role: role.name,
      status: platformUser.status,
    };
  });
}

export async function loginSuperAdmin(
  rawInput: z.input<typeof loginSchema>,
  meta: { ipAddress?: string; userAgent?: string; correlationId?: string }
) {
  const input = loginSchema.parse(rawInput);
  const email = normalizeEmail(input.email);
  const correlationId = meta.correlationId || crypto.randomUUID();

  const operator = await platformDb
    .selectFrom("platform_users as pu")
    .innerJoin("identities as i", "i.id", "pu.identity_id")
    .select([
      "pu.id as platform_user_id",
      "pu.identity_id",
      "pu.display_name",
      "pu.email",
      "pu.status as platform_status",
      "i.status as identity_status",
      "i.deleted_at",
    ])
    .where("pu.email", "=", email)
    .executeTakeFirst();

  const logAttempt = async (
    eventStatus: "success" | "failure",
    identityId: string | null,
    reason?: string
  ) => {
    await platformDb
      .insertInto("auth_audit_logs")
      .values({
        identity_id: identityId,
        event_type: "login",
        event_status: eventStatus,
        ip_address: meta.ipAddress || null,
        user_agent: meta.userAgent || null,
        correlation_id: correlationId,
        metadata: JSON.stringify(reason ? { reason } : {}),
      })
      .execute();
  };

  if (
    !operator ||
    operator.platform_status !== "active" ||
    operator.identity_status !== "active" ||
    operator.deleted_at !== null
  ) {
    await logAttempt("failure", operator?.identity_id ?? null, "invalid_or_inactive_operator");
    throw new Error("Invalid email or password");
  }

  const cred = await platformDb
    .selectFrom("identity_credentials")
    .select(["id", "credential_hash"])
    .where("identity_id", "=", operator.identity_id)
    .where("credential_type", "=", "password")
    .where("revoked_at", "is", null)
    .executeTakeFirst();

  if (!cred || !(await bcrypt.compare(input.password, cred.credential_hash))) {
    await logAttempt("failure", operator.identity_id, "invalid_password");
    throw new Error("Invalid email or password");
  }

  const mfaMethod = await platformDb
    .selectFrom("mfa_methods")
    .select(["id", "verified_at"])
    .where("identity_id", "=", operator.identity_id)
    .where("status", "=", "active")
    .where("verified_at", "is not", null)
    .executeTakeFirst();

  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const session = await platformDb
    .insertInto("auth_sessions")
    .values({
      identity_id: operator.identity_id,
      session_context: "platform",
      authentication_method: "password",
      mfa_verified: false,
      ip_address: meta.ipAddress ?? null,
      user_agent: meta.userAgent ?? null,
      status: "active",
      expires_at: expiresAt,
    })
    .returning(["id", "expires_at"])
    .executeTakeFirstOrThrow();

  await platformDb
    .updateTable("identity_credentials")
    .set({ last_used_at: new Date() })
    .where("id", "=", cred.id)
    .execute();

  await logAttempt("success", operator.identity_id);

  const token = jwt.sign(
    { sub: operator.identity_id, sid: session.id, ctx: "platform", mfa: false },
    JWT_SECRET,
    { expiresIn: "2h" }
  );

  return {
    token,
    sessionId: session.id,
    requiresMfa: true,
    mfaEnrolled: Boolean(mfaMethod),
    operator: { email: operator.email, displayName: operator.display_name },
  };
}

export async function enrollMfa(identityId: string, operatorEmail: string) {
  const secret = base32Encode(crypto.randomBytes(20));
  const secretRef =
    config.APP_ENV === "local"
      ? `local-totp:${secret}`
      : `projects/careeros/secrets/mfa-${identityId}`;

  const rawRecoveryCodes = Array.from({ length: 8 }, () =>
    crypto.randomBytes(5).toString("hex").toUpperCase()
  );

  await platformDb.transaction().execute(async (tx) => {
    await tx
      .deleteFrom("mfa_methods")
      .where("identity_id", "=", identityId)
      .where("method_type", "=", "totp")
      .where("verified_at", "is", null)
      .execute();

    await tx
      .insertInto("mfa_methods")
      .values({
        identity_id: identityId,
        method_type: "totp",
        encrypted_secret_ref: secretRef,
        credential_metadata: JSON.stringify({ issuer: "CareerOS Super Admin" }),
        is_primary: true,
        status: "pending",
      })
      .execute();

    await tx
      .updateTable("mfa_recovery_codes")
      .set({ revoked_at: new Date() })
      .where("identity_id", "=", identityId)
      .where("revoked_at", "is", null)
      .execute();

    await tx
      .insertInto("mfa_recovery_codes")
      .values(
        rawRecoveryCodes.map((code) => ({
          identity_id: identityId,
          code_hash: sha256(code),
        }))
      )
      .execute();
  });

  const otpAuthUrl = `otpauth://totp/CareerOS:${encodeURIComponent(
    operatorEmail
  )}?secret=${secret}&issuer=${encodeURIComponent("CareerOS Super Admin")}`;

  return { otpAuthUrl, secret, recoveryCodes: rawRecoveryCodes };
}

export async function verifyMfaAndUpgradeSession(
  identityId: string,
  sessionId: string,
  rawInput: z.input<typeof mfaVerifySchema>,
  meta: { ipAddress?: string; userAgent?: string; correlationId?: string }
) {
  const { code } = mfaVerifySchema.parse(rawInput);
  const correlationId = meta.correlationId || crypto.randomUUID();

  const method = await platformDb
    .selectFrom("mfa_methods")
    .select(["id", "encrypted_secret_ref", "verified_at"])
    .where("identity_id", "=", identityId)
    .where("method_type", "=", "totp")
    .orderBy("created_at", "desc")
    .executeTakeFirst();

  if (!method?.encrypted_secret_ref?.startsWith("local-totp:")) {
    throw new Error("MFA method not enrolled or secret ref unavailable");
  }

  const secret = method.encrypted_secret_ref.replace("local-totp:", "");
  const valid = verifyTotp(secret, code);

  await platformDb
    .insertInto("auth_audit_logs")
    .values({
      identity_id: identityId,
      session_id: sessionId,
      event_type: "mfa",
      event_status: valid ? "success" : "failure",
      ip_address: meta.ipAddress || null,
      user_agent: meta.userAgent || null,
      correlation_id: correlationId,
      metadata: JSON.stringify({ method: "totp" }),
    })
    .execute();

  if (!valid) {
    throw new Error("Invalid MFA verification code");
  }

  return platformDb.transaction().execute(async (tx) => {
    await tx
      .updateTable("mfa_methods")
      .set({
        status: "active",
        verified_at: method.verified_at || new Date(),
        last_used_at: new Date(),
      })
      .where("id", "=", method.id)
      .execute();

    await tx
      .updateTable("auth_sessions")
      .set({ mfa_verified: true, last_active_at: new Date() })
      .where("id", "=", sessionId)
      .where("identity_id", "=", identityId)
      .execute();

    await tx
      .updateTable("identities")
      .set({ last_login_at: new Date() })
      .where("id", "=", identityId)
      .execute();

    const upgradedToken = jwt.sign(
      { sub: identityId, sid: sessionId, ctx: "platform", mfa: true },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    return { token: upgradedToken, mfaVerified: true };
  });
}

export async function verifyPlatformSession(token: string, requireMfa = true) {
  const claims = jwt.verify(token, JWT_SECRET, {
    algorithms: ["HS256"],
  }) as PlatformTokenClaims;
  if (claims.ctx !== "platform") {
    throw new Error("Invalid session context");
  }

  const session = await platformDb
    .selectFrom("auth_sessions")
    .select(["id", "identity_id", "mfa_verified", "status", "expires_at", "revoked_at"])
    .where("id", "=", claims.sid)
    .where("identity_id", "=", claims.sub)
    .executeTakeFirst();

  if (
    !session ||
    session.status !== "active" ||
    session.revoked_at !== null ||
    session.expires_at < new Date()
  ) {
    throw new Error("Session expired or revoked");
  }

  if (requireMfa && !session.mfa_verified) {
    throw new Error("MFA verification required");
  }

  return {
    identityId: session.identity_id,
    sessionId: session.id,
    mfaVerified: session.mfa_verified,
  };
}

export async function getSuperAdminMe(identityId: string) {
  const operator = await platformDb
    .selectFrom("platform_users as pu")
    .leftJoin("platform_user_roles as pur", (join) =>
      join.onRef("pur.identity_id", "=", "pu.identity_id").on("pur.status", "=", "active")
    )
    .leftJoin("platform_roles as pr", "pr.id", "pur.role_id")
    .select([
      "pu.id",
      "pu.identity_id",
      "pu.display_name",
      "pu.email",
      "pu.status",
      "pr.name as role_name",
      "pr.code as role_code",
    ])
    .where("pu.identity_id", "=", identityId)
    .executeTakeFirst();

  if (!operator) throw new Error("Platform operator not found");

  const [mfaMethod, recoveryCount] = await Promise.all([
    platformDb
      .selectFrom("mfa_methods")
      .select(["method_type", "verified_at", "last_used_at"])
      .where("identity_id", "=", identityId)
      .where("status", "=", "active")
      .where("verified_at", "is not", null)
      .executeTakeFirst(),
    platformDb
      .selectFrom("mfa_recovery_codes")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("identity_id", "=", identityId)
      .where("used_at", "is", null)
      .where("revoked_at", "is", null)
      .executeTakeFirst(),
  ]);

  return {
    email: operator.email,
    displayName: operator.display_name,
    role: operator.role_name ?? "Platform Operator",
    roleCode: operator.role_code ?? null,
    mfaEnrolled: Boolean(mfaMethod),
    method: mfaMethod?.method_type?.toUpperCase() ?? "TOTP",
    recoveryCodesRemaining: Number(recoveryCount?.count ?? 0),
    lastVerified: mfaMethod?.last_used_at ?? mfaMethod?.verified_at ?? null,
  };
}

export async function logoutSuperAdmin(
  identityId: string,
  sessionId: string,
  meta: { ipAddress?: string; userAgent?: string; correlationId?: string }
) {
  const now = new Date();
  await platformDb.transaction().execute(async (tx) => {
    await tx
      .updateTable("auth_sessions")
      .set({ status: "revoked", revoked_at: now })
      .where("id", "=", sessionId)
      .where("identity_id", "=", identityId)
      .execute();

    await tx
      .updateTable("refresh_tokens")
      .set({ revoked_at: now })
      .where("session_id", "=", sessionId)
      .where("revoked_at", "is", null)
      .execute();

    await tx
      .insertInto("auth_audit_logs")
      .values({
        identity_id: identityId,
        session_id: sessionId,
        event_type: "logout",
        event_status: "success",
        ip_address: meta.ipAddress ?? null,
        user_agent: meta.userAgent ?? null,
        correlation_id: meta.correlationId || crypto.randomUUID(),
        metadata: JSON.stringify({}),
      })
      .execute();
  });

  return { loggedOut: true };
}
