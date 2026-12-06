import { platformDb } from "../../../config/database";

export async function listPlatformSessions() {
  return platformDb
    .selectFrom("auth_sessions as s")
    .innerJoin("platform_users as pu", "pu.identity_id", "s.identity_id")
    .select([
      "s.id",
      "s.identity_id",
      "pu.display_name as operator",
      "s.ip_address",
      "s.mfa_verified",
      "s.status",
      "s.last_active_at",
      "s.expires_at",
    ])
    .where("s.session_context", "=", "platform")
    .where("s.revoked_at", "is", null)
    .orderBy("s.last_active_at", "desc")
    .execute();
}

export async function revokePlatformSession(sessionId: string) {
  const now = new Date();
  const updated = await platformDb
    .updateTable("auth_sessions")
    .set({ status: "revoked", revoked_at: now })
    .where("id", "=", sessionId)
    .where("session_context", "=", "platform")
    .returning(["id", "status", "revoked_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Session '${sessionId}' not found`);
  return updated;
}

export async function revokeAllOperatorSessions(identityId: string) {
  const now = new Date();
  return platformDb
    .updateTable("auth_sessions")
    .set({ status: "revoked", revoked_at: now })
    .where("identity_id", "=", identityId)
    .where("session_context", "=", "platform")
    .where("revoked_at", "is", null)
    .returning(["id"])
    .execute();
}
