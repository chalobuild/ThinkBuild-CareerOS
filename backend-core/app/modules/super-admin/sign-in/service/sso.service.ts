import { z } from "zod";
import { platformDb } from "../../../../config/database";

export const createOidcProviderSchema = z.object({
  collegeId: z.uuid().nullable().default(null),
  providerCode: z.string().trim().min(1).max(64).default("google"),
  issuer: z.string().trim().url().default("https://accounts.google.com"),
  clientId: z.string().trim().min(1),
  clientSecretRef: z.string().trim().min(1).nullable().default(null),
  redirectUri: z.string().trim().url(),
  configuration: z.record(z.string(), z.unknown()).optional(),
  requireWorkspace: z.boolean().default(true),
  allowPersonalGoogle: z.boolean().default(false),
  allowJitRegistration: z.boolean().default(true),
  requireMfa: z.boolean().default(false),
  allowedDomainIds: z.array(z.uuid()).optional(),
});

export async function createOidcProvider(
  rawInput: z.input<typeof createOidcProviderSchema>
) {
  const input = createOidcProviderSchema.parse(rawInput);

  return platformDb.transaction().execute(async (tx) => {
    const provider = await tx
      .insertInto("auth_providers")
      .values({
        college_id: input.collegeId,
        provider_type: "oidc",
        provider_code: input.providerCode.toLowerCase(),
        issuer: input.issuer.replace(/\/+$/, ""),
        client_id: input.clientId,
        client_secret_ref: input.clientSecretRef,
        redirect_uri: input.redirectUri,
        status: "active",
        ...(input.configuration
          ? { configuration: JSON.stringify(input.configuration) }
          : {}),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    let policy = null;
    if (input.collegeId) {
      policy = await tx
        .insertInto("college_sso_policies")
        .values({
          college_id: input.collegeId,
          provider_id: provider.id,
          status: "active",
          require_workspace: input.requireWorkspace,
          allow_personal_google: input.allowPersonalGoogle,
          allow_jit_registration: input.allowJitRegistration,
          require_mfa: input.requireMfa,
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      if (input.allowedDomainIds && input.allowedDomainIds.length > 0) {
        await tx
          .insertInto("college_sso_allowed_domains")
          .values(
            input.allowedDomainIds.map((domainId) => ({
              policy_id: policy!.id,
              domain_id: domainId,
              college_id: input.collegeId!,
            }))
          )
          .execute();
      }
    }

    return { provider, policy };
  });
}

export const updateSsoPolicySchema = z.object({
  requireWorkspace: z.boolean().optional(),
  requireMfa: z.boolean().optional(),
  allowPersonalGoogle: z.boolean().optional(),
  allowJitRegistration: z.boolean().optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function listSsoProviders() {
  return platformDb
    .selectFrom("auth_providers as ap")
    .leftJoin("colleges as c", "c.id", "ap.college_id")
    .leftJoin("college_sso_policies as p", "p.provider_id", "ap.id")
    .select([
      "ap.id",
      "ap.college_id",
      "c.name as college_name",
      "ap.provider_type",
      "ap.provider_code",
      "ap.issuer",
      "ap.status",
      "p.id as policy_id",
      "p.status as policy_status",
      "p.require_workspace",
      "p.allow_personal_google",
      "p.allow_jit_registration",
      "p.require_mfa",
    ])
    .orderBy("ap.created_at", "desc")
    .execute();
}

export async function updateSsoPolicy(
  policyId: string,
  rawInput: z.input<typeof updateSsoPolicySchema>
) {
  const input = updateSsoPolicySchema.parse(rawInput);

  const updated = await platformDb
    .updateTable("college_sso_policies")
    .set({
      ...(input.requireWorkspace !== undefined ? { require_workspace: input.requireWorkspace } : {}),
      ...(input.requireMfa !== undefined ? { require_mfa: input.requireMfa } : {}),
      ...(input.allowPersonalGoogle !== undefined
        ? { allow_personal_google: input.allowPersonalGoogle }
        : {}),
      ...(input.allowJitRegistration !== undefined
        ? { allow_jit_registration: input.allowJitRegistration }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      updated_at: new Date(),
    })
    .where("id", "=", policyId)
    .returning([
      "id",
      "college_id",
      "status",
      "require_workspace",
      "allow_personal_google",
      "allow_jit_registration",
      "require_mfa",
    ])
    .executeTakeFirst();

  if (!updated) throw new Error(`SSO policy '${policyId}' not found`);
  return updated;
}

export async function attachAllowedDomainToPolicy(
  policyId: string,
  domainId: string,
  collegeId: string
) {
  return platformDb
    .insertInto("college_sso_allowed_domains")
    .values({ policy_id: policyId, domain_id: domainId, college_id: collegeId })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function detachAllowedDomainFromPolicy(
  policyId: string,
  domainId: string
) {
  const deleted = await platformDb
    .deleteFrom("college_sso_allowed_domains")
    .where("policy_id", "=", policyId)
    .where("domain_id", "=", domainId)
    .returningAll()
    .executeTakeFirst();

  if (!deleted) throw new Error("Allowed domain mapping not found");
  return deleted;
}
