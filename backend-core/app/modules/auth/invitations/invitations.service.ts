import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { config } from "../../../config/config";
import { platformDb } from "../../../config/database";
import { getTenantDb } from "../../../database/tenantDb.helper";
import { computeEmailHmac, normalizeEmail } from "../../../utils/computeHmac.helper";

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

export const createInvitationSchema = z.object({
  collegeId: z.uuid(),
  email: z.email(),
  invitationType: z.enum(["student", "staff", "tpo", "college_admin"]).default("staff"),
  invitedByIdentityId: z.uuid().nullable().default(null),
  expiresInHours: z.number().int().min(1).max(720).default(72),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().default(""),
  password: z.string().min(8).max(128).optional(),
});

export async function createCollegeInvitation(
  rawInput: z.input<typeof createInvitationSchema>
) {
  const input = createInvitationSchema.parse(rawInput);
  const email = normalizeEmail(input.email);
  const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);
  const rawToken = crypto.randomBytes(32).toString("base64url");

  const tenantDb = await getTenantDb(input.collegeId);
  const tenantInvitation = await tenantDb
    .insertInto("user_invitations")
    .values({
      invited_email: email,
      created_by_identity_id: input.invitedByIdentityId,
      status: "pending",
      expires_at: expiresAt,
    })
    .returning(["id"])
    .executeTakeFirstOrThrow();

  const platformInvitation = await platformDb
    .insertInto("invitations")
    .values({
      college_id: input.collegeId,
      invited_by: input.invitedByIdentityId,
      tenant_invitation_id: tenantInvitation.id,
      invitation_type: input.invitationType,
      email_lookup_hmac: computeEmailHmac(email),
      hmac_key_version: 1,
      token_hash: sha256(rawToken),
      status: "pending",
      expires_at: expiresAt,
    })
    .returning(["id", "college_id", "invitation_type", "status", "expires_at"])
    .executeTakeFirstOrThrow();

  return {
    invitation: platformInvitation,
    tenantInvitationId: tenantInvitation.id,
    inviteToken: rawToken, // send this via email to the user
  };
}

export async function acceptCollegeInvitation(
  rawInput: z.input<typeof acceptInvitationSchema>
) {
  const input = acceptInvitationSchema.parse(rawInput);
  const tokenHash = sha256(input.token);
  const now = new Date();

  const invitation = await platformDb
    .selectFrom("invitations")
    .selectAll()
    .where("token_hash", "=", tokenHash)
    .where("status", "=", "pending")
    .where("revoked_at", "is", null)
    .where("expires_at", ">", now)
    .executeTakeFirst();

  if (!invitation) {
    throw new Error("Invitation token is invalid, expired, or already used");
  }

  const tenantDb = await getTenantDb(invitation.college_id);
  const tenantInvite = await tenantDb
    .selectFrom("user_invitations")
    .select(["id", "invited_email", "status"])
    .where("id", "=", invitation.tenant_invitation_id)
    .executeTakeFirst();

  if (!tenantInvite || tenantInvite.status !== "pending") {
    throw new Error("Tenant invitation is no longer pending");
  }

  const email = normalizeEmail(tenantInvite.invited_email);
  const emailHmac = computeEmailHmac(email);
  const passwordHash = input.password
    ? await bcrypt.hash(input.password, config.BCRYPT_ROUNDS)
    : null;

  // 1. Find or create platform identity + identifier (+ optional password)
  const identityId = await platformDb.transaction().execute(async (tx) => {
    const existing = await tx
      .selectFrom("identity_identifiers")
      .select("identity_id")
      .where("identifier_type", "=", "email")
      .where("lookup_hmac", "=", emailHmac)
      .where("revoked_at", "is", null)
      .executeTakeFirst();

    let id: string;
    if (existing) {
      id = existing.identity_id;
    } else {
      const created = await tx
        .insertInto("identities")
        .values({
          first_name: input.firstName,
          last_name: input.lastName,
          avatar_url: "",
          status: "active",
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      id = created.id;

      await tx
        .insertInto("identity_identifiers")
        .values({
          identity_id: id,
          identifier_type: "email",
          lookup_hmac: emailHmac,
          hmac_key_version: 1,
          verified_at: now,
          is_primary: true,
        })
        .execute();
    }

    if (passwordHash) {
      await tx
        .insertInto("identity_credentials")
        .values({
          identity_id: id,
          credential_type: "password",
          credential_hash: passwordHash,
          algorithm: "bcrypt",
        })
        .execute();
    }

    return id;
  });

  // 2. Create/reuse user in tenant DB and mark tenant invitation accepted
  const existingTenantUser = await tenantDb
    .selectFrom("users")
    .select("id")
    .where("identity_id", "=", identityId)
    .executeTakeFirst();

  const tenantUserId = existingTenantUser
    ? existingTenantUser.id
    : (
        await tenantDb
          .insertInto("users")
          .values({
            identity_id: identityId,
            display_name: `${input.firstName} ${input.lastName}`.trim(),
            institutional_email: email,
            invited_by_identity_id: invitation.invited_by,
            status: "active",
            joined_at: now,
          })
          .returning("id")
          .executeTakeFirstOrThrow()
      ).id;

  await tenantDb
    .updateTable("user_invitations")
    .set({
      status: "accepted",
      accepted_user_id: tenantUserId,
      accepted_at: now,
      updated_at: now,
    })
    .where("id", "=", tenantInvite.id)
    .execute();

  // 3. Link identity <-> college and mark platform invitation accepted
  await platformDb.transaction().execute(async (tx) => {
    const existingMembership = await tx
      .selectFrom("identity_tenants")
      .select("id")
      .where("identity_id", "=", identityId)
      .where("college_id", "=", invitation.college_id)
      .executeTakeFirst();

    if (!existingMembership) {
      await tx
        .insertInto("identity_tenants")
        .values({
          identity_id: identityId,
          college_id: invitation.college_id,
          tenant_user_id: tenantUserId,
          status: "active",
          joined_at: now,
        })
        .execute();
    }

    await tx
      .updateTable("invitations")
      .set({
        status: "accepted",
        accepted_by: identityId,
        accepted_at: now,
      })
      .where("id", "=", invitation.id)
      .execute();
  });

  return {
    accepted: true,
    identityId,
    collegeId: invitation.college_id,
    tenantUserId,
  };
}