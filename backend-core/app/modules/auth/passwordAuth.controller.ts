import { Request, Response, NextFunction } from "express";
import {
  loginWithPassword,
  logoutTenantSession,
  rotateRefreshToken,
  switchTenantSession,
} from "./passwordAuth.service";
import {
  clearTenantAuthCookies,
  setTenantAuthCookies,
  TENANT_REFRESH_COOKIE,
} from "../../middleware/security.middleware";
import type { TenantAuthRequest } from "./tenantAuth.middleware";

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await loginWithPassword(req.body, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || undefined,
    });
    setTenantAuthCookies(res, result.accessToken, result.refreshToken);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function refreshTokenController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const refreshToken =
      (req.body?.refreshToken as string | undefined) ||
      (req.cookies?.[TENANT_REFRESH_COOKIE] as string | undefined);
    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: "refreshToken is required",
      });
    }

    const result = await rotateRefreshToken(refreshToken);
    setTenantAuthCookies(res, result.accessToken, result.refreshToken);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await logoutTenantSession(
      req.auth!.identityId,
      req.auth!.sessionId,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent") || undefined,
      }
    );
    clearTenantAuthCookies(res);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function meController(
  req: TenantAuthRequest,
  res: Response
) {
  return res.status(200).json({
    success: true,
    auth: req.auth,
  });
}

export async function switchTenantController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const collegeId = req.body?.collegeId as string | undefined;
    if (!collegeId) {
      return res.status(400).json({
        success: false,
        error: "collegeId is required",
      });
    }

    const result = await switchTenantSession({
      identityId: req.auth!.identityId,
      sessionId: req.auth!.sessionId,
      targetCollegeId: collegeId,
      authMethod: req.auth!.authMethod,
    });
    setTenantAuthCookies(res, result.accessToken);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}