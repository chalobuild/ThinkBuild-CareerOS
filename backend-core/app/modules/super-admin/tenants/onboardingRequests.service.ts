import { z } from "zod";
import { platformDb } from "../../../config/database";

export const submitOnboardingRequestSchema = z.object({
  collegeName: z.string().trim().min(2).max(200),
  collegeCode: z.string().trim().min(2).max(16),
  officialDomain: z.string().trim().min(3).max(255),
  requesterEmail: z.email(),
});

export async function listOnboardingRequests() {
  return platformDb
    .selectFrom("colleges")
    .select(["id", "name", "college_code", "official_domain", "status", "metadata", "created_at"])
    .where("deleted_at", "is", null)
    .where("status", "in", ["requested", "rejected", "active"])
    .orderBy("created_at", "desc")
    .execute();
}

export async function submitOnboardingRequest(
  rawInput: z.input<typeof submitOnboardingRequestSchema>
) {
  const input = submitOnboardingRequestSchema.parse(rawInput);
  const code = input.collegeCode.toUpperCase();
  const slug = code.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return platformDb
    .insertInto("colleges")
    .values({
      name: input.collegeName,
      college_code: code,
      slug,
      official_domain: input.officialDomain.toLowerCase(),
      status: "requested",
      metadata: JSON.stringify({ requesterEmail: input.requesterEmail.toLowerCase() }),
    })
    .returning(["id", "name", "college_code", "official_domain", "status", "created_at"])
    .executeTakeFirstOrThrow();
}

export async function approveOnboardingRequest(collegeId: string) {
  const updated = await platformDb
    .updateTable("colleges")
    .set({ status: "provisioning", updated_at: new Date() })
    .where("id", "=", collegeId)
    .where("status", "=", "requested")
    .returning(["id", "name", "college_code", "status", "updated_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Pending onboarding request '${collegeId}' not found`);
  return updated;
}

export async function rejectOnboardingRequest(collegeId: string, reason?: string) {
  const updated = await platformDb
    .updateTable("colleges")
    .set({
      status: "rejected",
      metadata: JSON.stringify({ rejectionReason: reason ?? "Rejected by platform admin" }),
      updated_at: new Date(),
    })
    .where("id", "=", collegeId)
    .where("status", "=", "requested")
    .returning(["id", "name", "college_code", "status", "updated_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Pending onboarding request '${collegeId}' not found`);
  return updated;
}
