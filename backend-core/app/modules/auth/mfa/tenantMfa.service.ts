import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { config } from "../../../config/config";
import { platformDb } from "../../../config/database";

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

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
    if (String(otp).padStart(6, "0") === code.trim()) return true;
  }
  return false;
}

export const verifyTenantMfaSchema = z.object({
  code: z.string().trim().min(6).max(16),
});

export async function enrollTenantMfa(identityId: string, label = "CareerOS User") {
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
        credential_metadata: JSON.stringify({ issuer: "CareerOS" }),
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
    label
  )}?secret=${secret}&issuer=${encodeURIComponent("CareerOS")}`;

  return { otpAuthUrl, secret, recoveryCodes: rawRecoveryCodes };
}

export async function verifyTenantMfaAndUpgradeSession(input: {
  identityId: string;
  sessionId: string;
  collegeId: string;
  tenantUserId: string;
  authMethod: string;
  code: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const { code } = verifyTenantMfaSchema.parse({ code: input.code });

  const method = await platformDb
    .selectFrom("mfa_methods")
    .select(["id", "encrypted_secret_ref", "verified_at"])
    .where("identity_id", "=", input.identityId)
    .where("method_type", "=", "totp")
    .orderBy("created_at", "desc")
    .executeTakeFirst();

  if (!method?.encrypted_secret_ref?.startsWith("local-totp:")) {
    throw new Error("MFA method not enrolled or secret ref unavailable");
  }

  const secret = method.encrypted_secret_ref.replace("local-totp:", "");
  let valid = verifyTotp(secret, code);
  let usedRecoveryCodeId: string | null = null;

  if (!valid) {
    const recovery = await platformDb
      .selectFrom("mfa_recovery_codes")
      .select(["id"])
      .where("identity_id", "=", input.identityId)
      .where("code_hash", "=", sha256(code.toUpperCase()))
      .where("used_at", "is", null)
      .where("revoked_at", "is", null)
      .executeTakeFirst();

    if (recovery) {
      valid = true;
      usedRecoveryCodeId = recovery.id;
    }
  }

  await platformDb
    .insertInto("auth_audit_logs")
    .values({
      identity_id: input.identityId,
      college_id: input.collegeId,
      session_id: input.sessionId,
      event_type: "mfa",
      event_status: valid ? "success" : "failure",
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      correlation_id: crypto.randomUUID(),
      metadata: JSON.stringify({
        method: usedRecoveryCodeId ? "recovery_code" : "totp",
      }),
    })
    .execute();

  if (!valid) {
    throw new Error("Invalid MFA verification code");
  }

  return platformDb.transaction().execute(async (tx) => {
    if (usedRecoveryCodeId) {
      await tx
        .updateTable("mfa_recovery_codes")
        .set({ used_at: new Date() })
        .where("id", "=", usedRecoveryCodeId)
        .execute();
    }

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
      .where("id", "=", input.sessionId)
      .where("identity_id", "=", input.identityId)
      .execute();

    const upgradedToken = jwt.sign(
      {
        sub: input.identityId,
        sid: input.sessionId,
        cid: input.collegeId,
        tid: input.tenantUserId,
        ctx: "tenant",
        amr: input.authMethod,
        mfa: true,
      },
      config.JWT_SECRET,
      { expiresIn: "2h" }
    );

    return { accessToken: upgradedToken, mfaVerified: true };
  });
}
