import crypto from "node:crypto";
import { z } from "zod";
import { config } from "../../../config/config";
import { platformDb } from "../../../config/database";
import { computeEmailHmac } from "../../../utils/computeHmac.helper";


function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export const sendInvitationSchema = z.object({
  collegeId: z.uuid(),
  invitedBy: z.uuid(),
  email: z.email(),
  invitationType: z.enum(["college_admin", "member"]).default("college_admin"),
  tenantInvitationId: z.uuid().optional(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export async function listInvitations() {
  return platformDb
    .selectFrom("invitations as inv")
    .innerJoin("colleges as c", "c.id", "inv.college_id")
    .leftJoin("platform_users as pu", "pu.identity_id", "inv.invited_by")
    .select([
      "inv.id",
      "c.name as college_name",
      "inv.invitation_type",
      "pu.display_name as invited_by_name",
      "inv.status",
      "inv.expires_at",
      "inv.accepted_at",
      "inv.revoked_at",
    ])
    .orderBy("inv.created_at", "desc")
    .execute();
}

export async function createInvitation(rawInput: z.input<typeof sendInvitationSchema>) {
  const input = sendInvitationSchema.parse(rawInput);
  const rawToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);

  return platformDb
    .insertInto("invitations")
    .values({
      college_id: input.collegeId,
      invited_by: input.invitedBy,
      tenant_invitation_id: input.tenantInvitationId ?? crypto.randomUUID(),
      invitation_type: input.invitationType,
      email_lookup_hmac: computeEmailHmac(input.email),
      hmac_key_version: 1,
      token_hash: sha256(rawToken),
      status: "pending",
      expires_at: expiresAt,
    })
    .returning(["id", "college_id", "invitation_type", "status", "expires_at"])
    .executeTakeFirstOrThrow();
}

export async function resendInvitation(invitationId: string, expiresInDays = 7) {
  const rawToken = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

  const updated = await platformDb
    .updateTable("invitations")
    .set({
      token_hash: sha256(rawToken),
      status: "pending",
      expires_at: expiresAt,
      revoked_at: null,
    })
    .where("id", "=", invitationId)
    .where("accepted_at", "is", null)
    .returning(["id", "status", "expires_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Invitation '${invitationId}' not found or already accepted`);
  return updated;
}

export async function revokeInvitation(invitationId: string) {
  const updated = await platformDb
    .updateTable("invitations")
    .set({ status: "revoked", revoked_at: new Date() })
    .where("id", "=", invitationId)
    .returning(["id", "status", "revoked_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Invitation '${invitationId}' not found`);
  return updated;
}
