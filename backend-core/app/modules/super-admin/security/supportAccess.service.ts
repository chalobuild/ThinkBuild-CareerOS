import { z } from "zod";
import { platformDb } from "../../../config/database";

export const createSupportGrantSchema = z.object({
  identityId: z.uuid(),
  collegeId: z.uuid(),
  approvedBy: z.uuid(),
  tenantRoleId: z.string().trim().min(1),
  tenantScopeId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500),
  ticketReference: z.string().trim().max(100).nullable().optional(),
  durationHours: z.number().int().min(1).max(72).default(4),
});

export async function listSupportGrants() {
  return platformDb
    .selectFrom("tenant_access_grants as g")
    .innerJoin("colleges as c", "c.id", "g.college_id")
    .innerJoin("platform_users as pu", "pu.identity_id", "g.identity_id")
    .select([
      "g.id",
      "c.name as college_name",
      "pu.email as operator_email",
      "g.tenant_role_id",
      "g.reason",
      "g.ticket_reference",
      "g.status",
      "g.valid_from",
      "g.valid_until",
      "g.revoked_at",
    ])
    .orderBy("g.created_at", "desc")
    .execute();
}

export async function createSupportGrant(rawInput: z.input<typeof createSupportGrantSchema>) {
  const input = createSupportGrantSchema.parse(rawInput);
  const validFrom = new Date();
  const validUntil = new Date(validFrom.getTime() + input.durationHours * 60 * 60 * 1000);

  return platformDb
    .insertInto("tenant_access_grants")
    .values({
      identity_id: input.identityId,
      college_id: input.collegeId,
      approved_by: input.approvedBy,
      tenant_role_id: input.tenantRoleId,
      tenant_scope_id: input.tenantScopeId,
      reason: input.reason,
      ticket_reference: input.ticketReference ?? null,
      status: "pending",
      valid_from: validFrom,
      valid_until: validUntil,
    })
    .returning(["id", "college_id", "status", "valid_from", "valid_until"])
    .executeTakeFirstOrThrow();
}

export async function approveSupportGrant(grantId: string, approvedBy: string) {
  const updated = await platformDb
    .updateTable("tenant_access_grants")
    .set({ status: "active", approved_by: approvedBy, updated_at: new Date() })
    .where("id", "=", grantId)
    .where("status", "=", "pending")
    .returning(["id", "status", "valid_until"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Pending support grant '${grantId}' not found`);
  return updated;
}

export async function revokeSupportGrant(grantId: string) {
  const updated = await platformDb
    .updateTable("tenant_access_grants")
    .set({ status: "revoked", revoked_at: new Date(), updated_at: new Date() })
    .where("id", "=", grantId)
    .returning(["id", "status", "revoked_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Support grant '${grantId}' not found`);
  return updated;
}
