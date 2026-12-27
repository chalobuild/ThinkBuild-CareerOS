import crypto from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { config } from "../../../config/config";
import { setTenantAuthCookies } from "../../../middleware/security.middleware";
import { resolveTenantByDomain, resolveTenantsByEmailDirectory } from "./domainResolver.service";
import { handleOidcCallback, selectTenantAfterOidc, startOidcLogin } from "./oidc.service";

const OIDC_BINDING_COOKIE = "careeros_oidc_bind";
const OIDC_MOBILE_REDIRECT_COOKIE = "careeros_oidc_mobile_redirect";

interface MobileHandoffEntry {
  result: Awaited<ReturnType<typeof handleOidcCallback>>;
  expiresAt: number;
}

const mobileHandoffStore = new Map<string, MobileHandoffEntry>();

function isAllowedMobileRedirectUri(uri: string): boolean {
  return (
    uri.startsWith("careeros://") ||
    uri.startsWith("exp://") ||
    uri.startsWith("http://localhost:") ||
    uri.startsWith("http://127.0.0.1:")
  );
}

function createMobileHandoffCode(
  result: Awaited<ReturnType<typeof handleOidcCallback>>
): string {
  const now = Date.now();
  for (const [key, entry] of mobileHandoffStore.entries()) {
    if (entry.expiresAt <= now) {
      mobileHandoffStore.delete(key);
    }
  }
  const code = crypto.randomBytes(32).toString("base64url");
  mobileHandoffStore.set(code, {
    result,
    expiresAt: now + 2 * 60 * 1000,
  });
  return code;
}

function appendQueryParam(baseUrl: string, key: string, value: string): string {
  const sep = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export async function discoverTenantByDomainController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const raw =
      (req.body?.email as string | undefined) ||
      (req.body?.domain as string | undefined) ||
      (req.query.email as string | undefined) ||
      (req.query.domain as string | undefined);

    if (!raw || !raw.trim()) {
      return res.status(400).json({
        success: false,
        error: "email or domain is required",
      });
    }

    const tenant = await resolveTenantByDomain(raw);
    if(tenant){
      return res.status(200).json({
        success: true,
        resolutionType: 'domain',
        tenant,
      });
    }

    if(raw.includes("@")){
      const directoryMatches = await resolveTenantsByEmailDirectory(raw);
      if(directoryMatches.length === 1){
        return res.status(200).json({
          success: true,
          resolutionType: 'directory',
          tenant: directoryMatches[0],
        })
      }

       if (directoryMatches.length > 1) {
      return res.status(200).json({
        success: true,
        resolutionType: "multiple_tenants",
        tenants: directoryMatches,
      });
    }
  }

    return res.status(404).json({
      success: false,
      error: "No verified college tenant or pre-provisioned account found",
    });
  } catch (err) {
    next(err);
  }
}

export async function startOidcController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { authorizationUrl, browserBindingToken } = await startOidcLogin({
      email: (req.query.email as string | undefined) || undefined,
      domain: (req.query.domain as string | undefined) || undefined,
      collegeId: (req.query.collegeId as string | undefined) || undefined,
      providerId: (req.query.providerId as string | undefined) || undefined,
      providerCode:
        (req.query.providerCode as string | undefined) ||
        (req.params.providerCode as string | undefined) ||
        "google",
    });

    const redirectUri = req.query.redirectUri as string | undefined;
    const isMobile = req.query.clientType === "mobile" || Boolean(redirectUri);

    if (isMobile) {
      if (!redirectUri || !isAllowedMobileRedirectUri(redirectUri)) {
        return res.status(400).json({
          success: false,
          error: "Valid mobile redirectUri is required",
        });
      }
      res.cookie(OIDC_MOBILE_REDIRECT_COOKIE, redirectUri, {
        httpOnly: true,
        sameSite: "lax",
        secure: config.NODE_ENV === "production",
        maxAge: 10 * 60 * 1000,
        path: "/auth/sso",
      });
    }

    res.cookie(OIDC_BINDING_COOKIE, browserBindingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.NODE_ENV === "production",
      maxAge: 10 * 60 * 1000,
      path: "/auth/sso",
    });

    if (req.query.mode === "json") {
      return res.status(200).json({
        success: true,
        authorizationUrl,
      });
    }

    return res.redirect(authorizationUrl);
  } catch (err) {
    next(err);
  }
}

export async function oidcCallbackController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const mobileRedirectUri = req.cookies?.[OIDC_MOBILE_REDIRECT_COOKIE] as
    | string
    | undefined;

  try {
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;
    const oidcError = req.query.error as string | undefined;
    const browserBindingToken = req.cookies?.[OIDC_BINDING_COOKIE] as
      | string
      | undefined;

    if (oidcError) {
      if (mobileRedirectUri && isAllowedMobileRedirectUri(mobileRedirectUri)) {
        res.clearCookie(OIDC_MOBILE_REDIRECT_COOKIE, { path: "/auth/sso" });
        return res.redirect(appendQueryParam(mobileRedirectUri, "error", oidcError));
      }
      return res.status(400).json({
        success: false,
        error: oidcError,
        errorDescription: req.query.error_description || undefined,
      });
    }

    if (!code || !state || !browserBindingToken) {
      const missingErr = "Missing code, state, or browser binding cookie";
      if (mobileRedirectUri && isAllowedMobileRedirectUri(mobileRedirectUri)) {
        res.clearCookie(OIDC_MOBILE_REDIRECT_COOKIE, { path: "/auth/sso" });
        return res.redirect(appendQueryParam(mobileRedirectUri, "error", missingErr));
      }
      return res.status(400).json({
        success: false,
        error: missingErr,
      });
    }

    res.clearCookie(OIDC_BINDING_COOKIE, { path: "/auth/sso" });
    if (mobileRedirectUri) {
      res.clearCookie(OIDC_MOBILE_REDIRECT_COOKIE, { path: "/auth/sso" });
    }

    const result = await handleOidcCallback({
      code,
      state,
      browserBindingToken,
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || undefined,
    });

    if (mobileRedirectUri && isAllowedMobileRedirectUri(mobileRedirectUri)) {
      const handoffCode = createMobileHandoffCode(result);
      return res.redirect(
        appendQueryParam(mobileRedirectUri, "handoffCode", handoffCode)
      );
    }

    if (!("requiresTenantSelection" in result && result.requiresTenantSelection)) {
      setTenantAuthCookies(res, result.accessToken, result.refreshToken);
    }

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    if (mobileRedirectUri && isAllowedMobileRedirectUri(mobileRedirectUri)) {
      res.clearCookie(OIDC_MOBILE_REDIRECT_COOKIE, { path: "/auth/sso" });
      const msg = err instanceof Error ? err.message : "SSO login failed";
      return res.redirect(appendQueryParam(mobileRedirectUri, "error", msg));
    }
    next(err);
  }
}

export async function exchangeMobileSsoController(
  req: Request,
  res: Response
) {
  const handoffCode = req.body?.handoffCode as string | undefined;
  if (!handoffCode) {
    return res.status(400).json({
      success: false,
      error: "handoffCode is required",
    });
  }

  const entry = mobileHandoffStore.get(handoffCode);
  mobileHandoffStore.delete(handoffCode);

  if (!entry || entry.expiresAt <= Date.now()) {
    return res.status(401).json({
      success: false,
      error: "Invalid or expired SSO handoff code",
    });
  }

  return res.status(200).json({
    success: true,
    ...entry.result,
  });
}

export async function selectTenantAfterOidcController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { selectionToken, collegeId } = req.body ?? {};
    if (!selectionToken || !collegeId) {
      return res.status(400).json({
        success: false,
        error: "selectionToken and collegeId are required",
      });
    }

    const result = await selectTenantAfterOidc({
      selectionToken,
      collegeId,
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || undefined,
    });
    setTenantAuthCookies(res, result.accessToken, result.refreshToken);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}
