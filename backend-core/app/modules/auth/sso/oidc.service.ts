import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import jwt from "jsonwebtoken";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { config } from "../../../config/config";
import {
  createTenantDatabaseConnection,
  platformDb,
} from "../../../config/database";
import { extractDomain, resolveTenantByDomain, resolveTenantsByEmailDirectory } from "./domainResolver.service";
import { computeEmailHmac, normalizeEmail } from "../../../utils/computeHmac.helper";
import { assertSafeOutboundUrl } from "../../../utils/assertSafeOutboundUrl.helper";

interface OidcDiscoveryDoc {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  userinfo_endpoint?: string;
}

const discoveryCache = new Map<
  string,
  { doc: OidcDiscoveryDoc; expiresAt: number }
>();

const PERSONAL_GOOGLE_DOMAINS = new Set(["gmail.com", "googlemail.com"]);

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function getEncryptionKey(): Buffer {
  return crypto.createHash("sha256").update(config.HMAC_SECRET).digest();
}

function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `enc:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

function decryptSecret(encoded: string): string {
  if (!encoded.startsWith("enc:")) {
    return encoded;
  }
  const [, ivB64, tagB64, dataB64] = encoded.split(":");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted secret reference");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

async function getOidcDiscovery(issuer: string): Promise<OidcDiscoveryDoc> {
  const normalizedIssuer = issuer.replace(/\/+$/, "");
  const cached = discoveryCache.get(normalizedIssuer);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.doc;
  }

  const discoveryUrl = `${normalizedIssuer}/.well-known/openid-configuration`;
  await assertSafeOutboundUrl(discoveryUrl);

  const res = await fetch(discoveryUrl, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(
      `Failed to fetch OIDC discovery for '${normalizedIssuer}' (${res.status})`
    );
  }

  const doc = (await res.json()) as OidcDiscoveryDoc;
  if (!doc.authorization_endpoint || !doc.token_endpoint || !doc.jwks_uri) {
    throw new Error(`Invalid OIDC discovery document for '${normalizedIssuer}'`);
  }

  await Promise.all([
    assertSafeOutboundUrl(doc.token_endpoint),
    assertSafeOutboundUrl(doc.jwks_uri),
  ]);

  discoveryCache.set(normalizedIssuer, {
    doc,
    expiresAt: Date.now() + 60 * 60 * 1000,
  });
  return doc;
}

async function resolveClientSecret(
  clientSecretRef: string | null,
  providerCode: string
): Promise<string> {
  if (clientSecretRef?.startsWith("env:")) {
    const val = process.env[clientSecretRef.slice(4)];
    if (!val) {
      throw new Error(`Missing env secret '${clientSecretRef.slice(4)}'`);
    }
    return val;
  }

  if (clientSecretRef?.startsWith("local:") && config.APP_ENV === "local") {
    return clientSecretRef.slice(6);
  }

  if (clientSecretRef?.startsWith("enc:")) {
    return decryptSecret(clientSecretRef);
  }

  if (providerCode === "google" && config.GOOGLE_CLIENT_SECRET) {
    return config.GOOGLE_CLIENT_SECRET;
  }

  if (clientSecretRef && config.APP_ENV === "local") {
    const raw = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
    const store = JSON.parse(raw) as Record<string, { clientSecret?: string }>;
    const secret = store[clientSecretRef]?.clientSecret;
    if (secret) return secret;
  }

  throw new Error(
    `Unable to resolve client secret for provider '${providerCode}'`
  );
}

async function resolveTenantDsn(credentialsSecretRef: string): Promise<string> {
  if (config.APP_ENV === "local") {
    const raw = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
    const store = JSON.parse(raw) as Record<string, { dsn?: string }>;
    const dsn = store[credentialsSecretRef]?.dsn;
    if (!dsn) {
      throw new Error(
        `Missing local tenant DSN for secret ref '${credentialsSecretRef}'`
      );
    }
    return dsn;
  }

  throw new Error(
    `Tenant secret resolution is not configured for APP_ENV=${config.APP_ENV}`
  );
}

export const startOidcSchema = z.object({
  email: z.email().optional(),
  domain: z.string().trim().min(3).optional(),
  collegeId: z.uuid().optional(),
  providerId: z.uuid().optional(),
  providerCode: z.string().trim().min(1).default("google"),
});

export async function startOidcLogin(
  rawInput: z.input<typeof startOidcSchema>
) {
  const input = startOidcSchema.parse(rawInput);

  let collegeId: string | null = input.collegeId ?? null;
  let resolvedDomain: string | null = input.domain
    ? extractDomain(input.domain)
    : input.email
      ? extractDomain(input.email)
      : null;

  if (!collegeId && resolvedDomain) {
    const tenant = await resolveTenantByDomain(resolvedDomain);
    if (tenant) {
      collegeId = tenant.college.id;
      resolvedDomain = tenant.domain.domain;
    } else if (input.email) {
      const matches = await resolveTenantsByEmailDirectory(input.email);
      if (matches.length === 1) {
        collegeId = matches[0].college.id;
      }
    }
  }

  let provider = null;
  if (input.providerId) {
    provider = await platformDb
      .selectFrom("auth_providers")
      .selectAll()
      .where("id", "=", input.providerId)
      .where("status", "=", "active")
      .where("provider_type", "=", "oidc")
      .executeTakeFirst();
  } else if (collegeId) {
    provider = await platformDb
      .selectFrom("auth_providers")
      .selectAll()
      .where("college_id", "=", collegeId)
      .where("provider_code", "=", input.providerCode.toLowerCase())
      .where("provider_type", "=", "oidc")
      .where("status", "=", "active")
      .executeTakeFirst();
  }

  if (!provider) {
    provider = await platformDb
      .selectFrom("auth_providers")
      .selectAll()
      .where("college_id", "is", null)
      .where("provider_code", "=", input.providerCode.toLowerCase())
      .where("provider_type", "=", "oidc")
      .where("status", "=", "active")
      .executeTakeFirst();
  }

  if (!provider) {
    throw new Error(
      `No active OIDC provider found for '${input.providerCode}'`
    );
  }

  let policy = null;
  if (collegeId) {
    policy = await platformDb
      .selectFrom("college_sso_policies")
      .selectAll()
      .where("college_id", "=", collegeId)
      .where("provider_id", "=", provider.id)
      .where("status", "=", "active")
      .executeTakeFirst();
  }

  const discovery = await getOidcDiscovery(provider.issuer);
  const state = crypto.randomBytes(32).toString("hex");
  const nonce = crypto.randomBytes(32).toString("hex");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const browserBindingToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await platformDb
    .insertInto("oauth_login_attempts")
    .values({
      college_id: collegeId,
      provider_id: provider.id,
      state_hash: sha256(state),
      nonce_hash: sha256(nonce),
      pkce_verifier_secret_ref: encryptSecret(codeVerifier),
      browser_binding_hash: sha256(browserBindingToken),
      redirect_uri: provider.redirect_uri,
      status: "pending",
      expires_at: expiresAt,
      consumed_at: null,
    })
    .execute();

  const providerConfig =
    (provider.configuration as Record<string, unknown> | null) ?? {};
  const scopes = Array.isArray(providerConfig.scopes)
    ? providerConfig.scopes.join(" ")
    : "openid email profile";

  const authUrl = new URL(discovery.authorization_endpoint);
  authUrl.searchParams.set("client_id", provider.client_id);
  authUrl.searchParams.set("redirect_uri", provider.redirect_uri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", scopes);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("nonce", nonce);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  if (input.email) {
    authUrl.searchParams.set("login_hint", normalizeEmail(input.email));
  }
  if (
    provider.provider_code === "google" &&
    policy?.require_workspace &&
    resolvedDomain
  ) {
    authUrl.searchParams.set("hd", resolvedDomain);
  }

  return {
    authorizationUrl: authUrl.toString(),
    browserBindingToken,
    expiresAt,
  };
}

export async function handleOidcCallback(input: {
  code: string;
  state: string;
  browserBindingToken: string;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
}) {
  const correlationId = input.correlationId || crypto.randomUUID();
  const stateHash = sha256(input.state);
  const browserHash = sha256(input.browserBindingToken);

  const attempt = await platformDb
    .updateTable("oauth_login_attempts")
    .set({
      status: "consumed",
      consumed_at: new Date(),
    })
    .where("state_hash", "=", stateHash)
    .where("browser_binding_hash", "=", browserHash)
    .where("status", "=", "pending")
    .where("consumed_at", "is", null)
    .where("expires_at", ">", new Date())
    .returningAll()
    .executeTakeFirst();

  if (!attempt) {
    throw new Error("Invalid, expired, or already consumed OAuth state");
  }

  const provider = await platformDb
    .selectFrom("auth_providers")
    .selectAll()
    .where("id", "=", attempt.provider_id)
    .where("status", "=", "active")
    .executeTakeFirst();

  if (!provider) {
    throw new Error("OIDC provider is missing or inactive");
  }

  const discovery = await getOidcDiscovery(provider.issuer);
  const clientSecret = await resolveClientSecret(
    provider.client_secret_ref,
    provider.provider_code
  );
  const codeVerifier = decryptSecret(attempt.pkce_verifier_secret_ref);

  await assertSafeOutboundUrl(discovery.token_endpoint);
  const tokenRes = await fetch(discovery.token_endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: input.code,
      client_id: provider.client_id,
      client_secret: clientSecret,
      redirect_uri: attempt.redirect_uri,
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    const errBody = await tokenRes.text();
    throw new Error(`OIDC token exchange failed (${tokenRes.status}): ${errBody}`);
  }

  const tokenData = (await tokenRes.json()) as {
    id_token?: string;
    access_token?: string;
  };
  if (!tokenData.id_token) {
    throw new Error("OIDC token response did not include an id_token");
  }

  await assertSafeOutboundUrl(discovery.jwks_uri);
  const jwks = createRemoteJWKSet(new URL(discovery.jwks_uri));
  const acceptedIssuers =
    provider.provider_code === "google"
      ? ["https://accounts.google.com", "accounts.google.com"]
      : [provider.issuer.replace(/\/+$/, "")];

  const { payload } = await jwtVerify(tokenData.id_token, jwks, {
    issuer: acceptedIssuers,
    audience: provider.client_id,
  });

  const nonceClaim = typeof payload.nonce === "string" ? payload.nonce : "";
  if (!nonceClaim || sha256(nonceClaim) !== attempt.nonce_hash) {
    throw new Error("OIDC nonce mismatch");
  }

  const rawEmail = typeof payload.email === "string" ? payload.email : "";
  if (!rawEmail) {
    throw new Error("OIDC ID token did not include an email claim");
  }
  if (payload.email_verified !== true) {
    throw new Error("OIDC email is not verified");
  }

  const email = normalizeEmail(rawEmail);
  const emailDomain = extractDomain(email);
  const hd = typeof payload.hd === "string" ? payload.hd.toLowerCase() : null;
  const subject = typeof payload.sub === "string" ? payload.sub : "";
  if (!subject) {
    throw new Error("OIDC ID token did not include a subject claim");
  }

  let collegeId = attempt.college_id;
  if (!collegeId) {
    const lookupDomain = hd || emailDomain;
    const resolved = await resolveTenantByDomain(lookupDomain);

    if (resolved) {
      collegeId = resolved.college.id;
    } else if (PERSONAL_GOOGLE_DOMAINS.has(emailDomain)) {
      const matches = await resolveTenantsByEmailDirectory(email);
      if (matches.length === 0) {
        throw new Error(
          "No pre-provisioned college account found for this Gmail address"
        );
      }
      if (matches.length > 1) {
        const selectionToken = jwt.sign(
          {
            ctx: "tenant_selection",
            email,
            sub: subject,
            iss: typeof payload.iss === "string" ? payload.iss : provider.issuer,
            pid: provider.id,
            amr: `oidc_${provider.provider_code}`,
          },
          config.JWT_SECRET,
          { expiresIn: "5m" }
        );

        return {
          requiresTenantSelection: true as const,
          selectionToken,
          colleges: matches.map((m) => m.college),
        };
      }
      collegeId = matches[0].college.id;
    } else {
      throw new Error(
        `No verified college tenant found for domain '${lookupDomain}'`
      );
    }
  }

  const policy = await platformDb
    .selectFrom("college_sso_policies")
    .selectAll()
    .where("college_id", "=", collegeId)
    .where("provider_id", "=", provider.id)
    .where("status", "=", "active")
    .executeTakeFirst();

  if (!policy) {
    throw new Error("No active SSO policy configured for this college");
  }

  const verifiedCollegeDomains = await platformDb
    .selectFrom("college_domains")
    .select(["id", "domain"])
    .where("college_id", "=", collegeId)
    .where("verification_status", "=", "verified")
    .where("revoked_at", "is", null)
    .execute();

  const allowedDomainRows = await platformDb
    .selectFrom("college_sso_allowed_domains")
    .select("domain_id")
    .where("policy_id", "=", policy.id)
    .execute();

  const permittedDomains =
    allowedDomainRows.length > 0
      ? verifiedCollegeDomains.filter((d) =>
          allowedDomainRows.some((a) => a.domain_id === d.id)
        )
      : verifiedCollegeDomains;

  if (provider.provider_code === "google") {
    if (!policy.allow_personal_google) {
      if (PERSONAL_GOOGLE_DOMAINS.has(emailDomain) || !hd) {
        throw new Error("Personal Google accounts are not allowed for this college");
      }
    }
    if (policy.require_workspace) {
      if (!hd || !permittedDomains.some((d) => d.domain === hd)) {
        throw new Error(
          `Google Workspace domain '${hd ?? "none"}' is not authorized for this college`
        );
      }
    }
  } else if (
    allowedDomainRows.length > 0 &&
    !permittedDomains.some((d) => d.domain === emailDomain)
  ) {
    throw new Error(
      `Email domain '${emailDomain}' is not authorized by college SSO policy`
    );
  }

  const emailHmac = computeEmailHmac(email);
  const firstName =
    typeof payload.given_name === "string" && payload.given_name.trim()
      ? payload.given_name.trim()
      : email.split("@")[0];
  const lastName =
    typeof payload.family_name === "string" && payload.family_name.trim()
      ? payload.family_name.trim()
      : "";
  const avatarUrl =
    typeof payload.picture === "string" ? payload.picture : "";

  const issuerKey =
    typeof payload.iss === "string" ? payload.iss : provider.issuer;

  const identityId = await platformDb.transaction().execute(async (tx) => {
    const existingProviderLink = await tx
      .selectFrom("identity_providers")
      .select(["id", "identity_id"])
      .where("issuer", "=", issuerKey)
      .where("provider_subject", "=", subject)
      .where("revoked_at", "is", null)
      .executeTakeFirst();

    if (existingProviderLink) {
      await tx
        .updateTable("identity_providers")
        .set({ last_used_at: new Date(), updated_at: new Date() })
        .where("id", "=", existingProviderLink.id)
        .execute();
      return existingProviderLink.identity_id;
    }

    const existingEmailIdentifier = await tx
      .selectFrom("identity_identifiers")
      .select(["identity_id"])
      .where("identifier_type", "=", "email")
      .where("lookup_hmac", "=", emailHmac)
      .where("revoked_at", "is", null)
      .executeTakeFirst();

    if (existingEmailIdentifier) {
      await tx
        .insertInto("identity_providers")
        .values({
          identity_id: existingEmailIdentifier.identity_id,
          issuer: issuerKey,
          provider_subject: subject,
          first_provider_id: provider.id,
          last_used_at: new Date(),
        })
        .execute();
      return existingEmailIdentifier.identity_id;
    }

    if (!policy.allow_jit_registration) {
      throw new Error(
        "Account not found and JIT registration is disabled for this college"
      );
    }

    const identity = await tx
      .insertInto("identities")
      .values({
        first_name: firstName,
        last_name: lastName,
        avatar_url: avatarUrl,
        status: "active",
        last_login_at: new Date(),
      })
      .returning(["id"])
      .executeTakeFirstOrThrow();

    await tx
      .insertInto("identity_identifiers")
      .values({
        identity_id: identity.id,
        identifier_type: "email",
        lookup_hmac: emailHmac,
        hmac_key_version: 1,
        verified_at: new Date(),
        is_primary: true,
      })
      .execute();

    await tx
      .insertInto("identity_providers")
      .values({
        identity_id: identity.id,
        issuer: issuerKey,
        provider_subject: subject,
        first_provider_id: provider.id,
        last_used_at: new Date(),
      })
      .execute();

    return identity.id;
  });

  let membership = await platformDb
    .selectFrom("identity_tenants")
    .selectAll()
    .where("identity_id", "=", identityId)
    .where("college_id", "=", collegeId)
    .executeTakeFirst();

  if (!membership) {
    if (!policy.allow_jit_registration) {
      throw new Error(
        "You do not have an active membership in this college tenant"
      );
    }

    const collegeDbMeta = await platformDb
      .selectFrom("college_databases")
      .select(["credentials_secret_ref", "status"])
      .where("college_id", "=", collegeId)
      .where("status", "=", "ready")
      .executeTakeFirst();

    if (!collegeDbMeta) {
      throw new Error("College tenant database is not ready");
    }

    const tenantDsn = await resolveTenantDsn(
      collegeDbMeta.credentials_secret_ref
    );
    const tenantDb = createTenantDatabaseConnection(tenantDsn);
    let tenantUserId: string;
    try {
      const existingTenantUser = await tenantDb
        .selectFrom("users")
        .select("id")
        .where("identity_id", "=", identityId)
        .executeTakeFirst();

      if (existingTenantUser) {
        tenantUserId = existingTenantUser.id;
      } else {
        const displayName = `${firstName} ${lastName}`.trim() || email;
        const createdTenantUser = await tenantDb
          .insertInto("users")
          .values({
            identity_id: identityId,
            display_name: displayName,
            institutional_email: email,
            status: "active",
            joined_at: new Date(),
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        tenantUserId = createdTenantUser.id;
      }
    } finally {
      await tenantDb.destroy();
    }

    membership = await platformDb
      .insertInto("identity_tenants")
      .values({
        identity_id: identityId,
        college_id: collegeId,
        tenant_user_id: tenantUserId,
        status: "active",
        joined_at: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  if (membership.status !== "active" || membership.suspended_at !== null) {
    throw new Error("College tenant membership is not active");
  }

  const sessionExpiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const session = await platformDb
    .insertInto("auth_sessions")
    .values({
      identity_id: identityId,
      membership_id: membership.id,
      session_context: "tenant",
      authentication_method: `oidc_${provider.provider_code}`,
      mfa_verified: !policy.require_mfa,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      status: "active",
      expires_at: sessionExpiresAt,
    })
    .returning(["id", "expires_at"])
    .executeTakeFirstOrThrow();

  const rawRefreshToken = crypto.randomBytes(48).toString("base64url");
  await platformDb
    .insertInto("refresh_tokens")
    .values({
      session_id: session.id,
      token_family_id: crypto.randomUUID(),
      token_hash: sha256(rawRefreshToken),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    })
    .execute();

  await platformDb
    .insertInto("auth_audit_logs")
    .values({
      identity_id: identityId,
      college_id: collegeId,
      session_id: session.id,
      event_type: "oidc_sso_login",
      event_status: "success",
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      correlation_id: correlationId,
      metadata: JSON.stringify({
        providerCode: provider.provider_code,
        issuer: provider.issuer,
        emailDomain,
      }),
    })
    .execute();

  const accessToken = jwt.sign(
    {
      sub: identityId,
      sid: session.id,
      cid: collegeId,
      tid: membership.tenant_user_id,
      ctx: "tenant",
      mfa: !policy.require_mfa,
    },
    config.JWT_SECRET,
    { expiresIn: "2h" }
  );

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    sessionId: session.id,
    collegeId,
    identityId,
    tenantUserId: membership.tenant_user_id,
    mfaRequired: policy.require_mfa,
  };
}

export async function selectTenantAfterOidc(input: {
  selectionToken: string;
  collegeId: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const claims = jwt.verify(input.selectionToken, config.JWT_SECRET, {
    algorithms: ["HS256"],
  }) as {
    ctx: string;
    email: string;
    pid: string;
    amr: string;
  };

  if (claims.ctx !== "tenant_selection") {
    throw new Error("Invalid tenant selection token");
  }

  const emailHmac = computeEmailHmac(claims.email);

  const row = await platformDb
    .selectFrom("identity_identifiers as ii")
    .innerJoin("identity_tenants as it", "it.identity_id", "ii.identity_id")
    .select([
      "ii.identity_id",
      "it.id as membership_id",
      "it.tenant_user_id",
      "it.status",
      "it.suspended_at",
    ])
    .where("ii.identifier_type", "=", "email")
    .where("ii.lookup_hmac", "=", emailHmac)
    .where("ii.revoked_at", "is", null)
    .where("it.college_id", "=", input.collegeId)
    .executeTakeFirst();

  if (!row || row.status !== "active" || row.suspended_at !== null) {
    throw new Error("Active membership not found for selected college");
  }

  const policy = await platformDb
    .selectFrom("college_sso_policies")
    .select(["require_mfa"])
    .where("college_id", "=", input.collegeId)
    .where("provider_id", "=", claims.pid)
    .where("status", "=", "active")
    .executeTakeFirst();

  if (!policy) {
    throw new Error("No active SSO policy for selected college");
  }

  const session = await platformDb
    .insertInto("auth_sessions")
    .values({
      identity_id: row.identity_id,
      membership_id: row.membership_id,
      session_context: "tenant",
      authentication_method: claims.amr,
      mfa_verified: !policy.require_mfa,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      status: "active",
      expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000),
    })
    .returning(["id"])
    .executeTakeFirstOrThrow();

  const rawRefreshToken = crypto.randomBytes(48).toString("base64url");
  await platformDb
    .insertInto("refresh_tokens")
    .values({
      session_id: session.id,
      token_family_id: crypto.randomUUID(),
      token_hash: sha256(rawRefreshToken),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    })
    .execute();

  const accessToken = jwt.sign(
    {
      sub: row.identity_id,
      sid: session.id,
      cid: input.collegeId,
      tid: row.tenant_user_id,
      ctx: "tenant",
      amr: claims.amr,
      mfa: !policy.require_mfa,
    },
    config.JWT_SECRET,
    { expiresIn: "2h" }
  );

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    sessionId: session.id,
    collegeId: input.collegeId,
    identityId: row.identity_id,
    tenantUserId: row.tenant_user_id,
    mfaRequired: policy.require_mfa,
  };
}
