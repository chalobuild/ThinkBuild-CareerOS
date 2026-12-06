import { Request, Response, NextFunction } from "express";
import { config } from "../../../config/config";
import { resolveTenantByDomain, resolveTenantsByEmailDirectory } from "./domainResolver.service";
import { handleOidcCallback, selectTenantAfterOidc, startOidcLogin } from "./oidc.service";

const OIDC_BINDING_COOKIE = "careeros_oidc_bind";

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
  try {
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;
    const oidcError = req.query.error as string | undefined;
    const browserBindingToken = req.cookies?.[OIDC_BINDING_COOKIE] as
      | string
      | undefined;

    if (oidcError) {
      return res.status(400).json({
        success: false,
        error: oidcError,
        errorDescription: req.query.error_description || undefined,
      });
    }

    if (!code || !state || !browserBindingToken) {
      return res.status(400).json({
        success: false,
        error: "Missing code, state, or browser binding cookie",
      });
    }

    res.clearCookie(OIDC_BINDING_COOKIE, { path: "/auth/sso" });

    const result = await handleOidcCallback({
      code,
      state,
      browserBindingToken,
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || undefined,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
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
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}
