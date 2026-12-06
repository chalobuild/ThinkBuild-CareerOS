import crypto from "node:crypto";
import { z } from "zod";
import { platformDb } from "../../../../config/database";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export const addDomainSchema = z.object({
  collegeId: z.uuid(),
  domain: z.string().trim().min(3).max(255),
  domainType: z.enum(["primary", "workspace"]).default("workspace"),
});

export async function listCollegeDomains() {
  return platformDb
    .selectFrom("college_domains as cd")
    .innerJoin("colleges as c", "c.id", "cd.college_id")
    .select([
      "cd.id",
      "cd.college_id",
      "c.name as college_name",
      "cd.domain",
      "cd.domain_type",
      "cd.verification_status",
      "cd.verified_at",
      "cd.revoked_at",
      "cd.created_at",
    ])
    .orderBy("cd.created_at", "desc")
    .execute();
}

export async function addCollegeDomain(rawInput: z.input<typeof addDomainSchema>) {
  const input = addDomainSchema.parse(rawInput);
  const rawToken = crypto.randomBytes(16).toString("hex");

  const inserted = await platformDb
    .insertInto("college_domains")
    .values({
      college_id: input.collegeId,
      domain: input.domain.toLowerCase(),
      domain_type: input.domainType,
      verification_status: "pending",
      verification_token_hash: sha256(rawToken),
    })
    .returning(["id", "college_id", "domain", "domain_type", "verification_status", "created_at"])
    .executeTakeFirstOrThrow();

  return { ...inserted, dnsTxtChallenge: `careeros-verify=${rawToken}` };
}

export async function verifyCollegeDomain(domainId: string) {
  const updated = await platformDb
    .updateTable("college_domains")
    .set({
      verification_status: "verified",
      verified_at: new Date(),
      updated_at: new Date(),
    })
    .where("id", "=", domainId)
    .where("revoked_at", "is", null)
    .returning(["id", "domain", "verification_status", "verified_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Domain '${domainId}' not found or already revoked`);
  return updated;
}

export async function revokeCollegeDomain(domainId: string) {
  const updated = await platformDb
    .updateTable("college_domains")
    .set({
      verification_status: "revoked",
      revoked_at: new Date(),
      updated_at: new Date(),
    })
    .where("id", "=", domainId)
    .returning(["id", "domain", "verification_status", "revoked_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Domain '${domainId}' not found`);
  return updated;
}
