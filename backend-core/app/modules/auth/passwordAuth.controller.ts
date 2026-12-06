import { Request, Response, NextFunction } from "express";
import {
  loginWithPassword,
  logoutTenantSession,
  rotateRefreshToken,
  switchTenantSession,
} from "./passwordAuth.service";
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
    const refreshToken = req.body?.refreshToken as string | undefined;
    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: "refreshToken is required",
      });
    }

    const result = await rotateRefreshToken(refreshToken);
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
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}