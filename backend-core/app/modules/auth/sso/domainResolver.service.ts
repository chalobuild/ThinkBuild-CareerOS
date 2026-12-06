import { platformDb } from "../../../config/database";
import { computeEmailHmac } from "../../../utils/computeHmac.helper";
export interface ResolvedSsoProvider {
  providerId: string;
  providerCode: string;
  providerType: string;
  issuer: string;
  policyId: string | null;
  requireWorkspace: boolean;
  allowPersonalGoogle: boolean;
  allowJitRegistration: boolean;
  requireMfa: boolean;
}

export interface ResolvedTenantByDomain {
  college: {
    id: string;
    name: string;
    slug: string;
    collegeCode: string;
    officialDomain: string;
  };
  domain: {
    id: string;
    domain: string;
    domainType: string;
  };
  providers: ResolvedSsoProvider[];
}

export interface DirectoryMatchedTenant {
  college: {
    id: string;
    name: string;
    slug: string;
    collegeCode: string;
  };
  providers: ResolvedSsoProvider[];
}

export function extractDomain(domainOrEmail: string): string {
  const trimmed = domainOrEmail.trim().toLowerCase();
  if (!trimmed) {
    throw new Error("Domain or email is required");
  }

  if (trimmed.includes("@")) {
    const parts = trimmed.split("@");
    const domain = parts[parts.length - 1]?.trim();
    if (!domain) throw new Error("Invalid email address");
    return domain;
  }

  try {
    const withScheme = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return trimmed.split(":")[0].toLowerCase();
  }
}

export async function resolveTenantByDomain(
  domainOrEmail: string
): Promise<ResolvedTenantByDomain | null> {
  const normalizedDomain = extractDomain(domainOrEmail);

  const match = await platformDb
    .selectFrom("college_domains as cd")
    .innerJoin("colleges as c", "c.id", "cd.college_id")
    .select([
      "c.id as college_id",
      "c.name as college_name",
      "c.slug as college_slug",
      "c.college_code",
      "c.official_domain",
      "cd.id as domain_id",
      "cd.domain",
      "cd.domain_type",
    ])
    .where("cd.domain", "=", normalizedDomain)
    .where("cd.verification_status", "=", "verified")
    .where("cd.revoked_at", "is", null)
    .where("c.status", "=", "active")
    .where("c.deleted_at", "is", null)
    .executeTakeFirst();

  if (!match) {
    return null;
  }

  const policies = await platformDb
    .selectFrom("college_sso_policies as p")
    .innerJoin("auth_providers as ap", "ap.id", "p.provider_id")
    .select([
      "ap.id as provider_id",
      "ap.provider_code",
      "ap.provider_type",
      "ap.issuer",
      "p.id as policy_id",
      "p.require_workspace",
      "p.allow_personal_google",
      "p.allow_jit_registration",
      "p.require_mfa",
    ])
    .where("p.college_id", "=", match.college_id)
    .where("p.status", "=", "active")
    .where("ap.status", "=", "active")
    .where("ap.provider_type", "=", "oidc")
    .execute();

  const allowedProviders: ResolvedSsoProvider[] = [];

  for (const row of policies) {
    const allowedDomains = await platformDb
      .selectFrom("college_sso_allowed_domains")
      .select("domain_id")
      .where("policy_id", "=", row.policy_id)
      .execute();

    if (
      allowedDomains.length > 0 &&
      !allowedDomains.some((d) => d.domain_id === match.domain_id)
    ) {
      continue;
    }

    allowedProviders.push({
      providerId: row.provider_id,
      providerCode: row.provider_code,
      providerType: row.provider_type,
      issuer: row.issuer,
      policyId: row.policy_id,
      requireWorkspace: row.require_workspace,
      allowPersonalGoogle: row.allow_personal_google,
      allowJitRegistration: row.allow_jit_registration,
      requireMfa: row.require_mfa,
    });
  }

  return {
    college: {
      id: match.college_id,
      name: match.college_name,
      slug: match.college_slug,
      collegeCode: match.college_code,
      officialDomain: match.official_domain,
    },
    domain: {
      id: match.domain_id,
      domain: match.domain,
      domainType: match.domain_type,
    },
    providers: allowedProviders,
  };
}


export async function resolveTenantsByEmailDirectory(
  email: string
): Promise<DirectoryMatchedTenant[]> {
  const lookupHmac = computeEmailHmac(email);
  const memberships = await platformDb
    .selectFrom("identity_identifiers as ii")
    .innerJoin("identity_tenants as it", "it.identity_id", "ii.identity_id")
    .innerJoin("colleges as c", "c.id", "it.college_id")
    .select([
      "c.id as college_id",
      "c.name as college_name",
      "c.slug as college_slug",
      "c.college_code",
    ])
    .where("ii.identifier_type", "=", "email")
    .where("ii.lookup_hmac", "=", lookupHmac)
    .where("ii.revoked_at", "is", null)
    .where("it.status", "=", "active")
    .where("it.suspended_at", "is", null)
    .where("c.status", "=", "active")
    .where("c.deleted_at", "is", null)
    .execute();

  const results: DirectoryMatchedTenant[] = [];

  for (const m of memberships) {
    const policies = await platformDb
      .selectFrom("college_sso_policies as p")
      .innerJoin("auth_providers as ap", "ap.id", "p.provider_id")
      .select([
        "ap.id as provider_id",
        "ap.provider_code",
        "ap.provider_type",
        "ap.issuer",
        "p.id as policy_id",
        "p.require_workspace",
        "p.allow_personal_google",
        "p.allow_jit_registration",
        "p.require_mfa",
      ])
      .where("p.college_id", "=", m.college_id)
      .where("p.status", "=", "active")
      .where("p.allow_personal_google", "=", true)
      .where("ap.status", "=", "active")
      .where("ap.provider_type", "=", "oidc")
      .execute();

    if (policies.length === 0) continue;

    results.push({
      college: {
        id: m.college_id,
        name: m.college_name,
        slug: m.college_slug,
        collegeCode: m.college_code,
      },
      providers: policies.map((row) => ({
        providerId: row.provider_id,
        providerCode: row.provider_code,
        providerType: row.provider_type,
        issuer: row.issuer,
        policyId: row.policy_id,
        requireWorkspace: row.require_workspace,
        allowPersonalGoogle: row.allow_personal_google,
        allowJitRegistration: row.allow_jit_registration,
        requireMfa: row.require_mfa,
      })),
    });
  }

  return results;
}