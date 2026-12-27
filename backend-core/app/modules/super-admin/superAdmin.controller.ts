import { Response , NextFunction } from "express";

import { enrollMfa, getSuperAdminMe, loginSuperAdmin, logoutSuperAdmin, verifyMfaAndUpgradeSession } from "./superAdmin.service";
import { getPlatformOverview } from "./superAdmin.service";
import {
  clearSuperAdminAuthCookie,
  setSuperAdminAuthCookie,
} from "../../middleware/security.middleware";
import type { SuperAdminRequest } from "./auth/superAdminAuth.middleware";

export async function superAdminLoginController(req: SuperAdminRequest, res: Response, next: NextFunction){
    try{
        const result = await loginSuperAdmin(req.body, {
            ipAddress: req.ip,
            userAgent: req.get('user-agent') || "undefined",
        });

        setSuperAdminAuthCookie(res, result.token);
        return res.status(200).json({
            success: true,
            ...result
        });
    }catch(err){
        next(err);
    }
}


export async function superAdminEnrollMfaController(req: SuperAdminRequest, res: Response, next: NextFunction){
    try{
        const me = await getSuperAdminMe(req.superAdmin!.identityId);
        const result = await enrollMfa(req.superAdmin!.identityId, me.email);
        return res.status(200).json({
            success: true,
            ...result
        });
    }catch(err){
        next(err);
    }
}


export async function superAdminVerifyMfaController(req: SuperAdminRequest, res: Response, next: NextFunction){
    try{
        const result = await verifyMfaAndUpgradeSession(req.superAdmin!.identityId, req.superAdmin!.sessionId, req.body, {
            ipAddress: req.ip,
            userAgent: req.get("user-agent") || undefined
        });

        setSuperAdminAuthCookie(res, result.token);
        return res.status(200).json({
            success: true,
            ...result
        });
    }catch(err){
        next(err);
    }
}

export async function superAdminMeController(
  req: SuperAdminRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const operator = await getSuperAdminMe(req.superAdmin!.identityId);
    return res.status(200).json({
      success: true,
      operator,
      mfaVerified: req.superAdmin!.mfaVerified,
      sessionId: req.superAdmin!.sessionId,
    });
  } catch (err) {
    next(err);
  }
}


export async function superAdminLogoutController(
  req: SuperAdminRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await logoutSuperAdmin(
      req.superAdmin!.identityId,
      req.superAdmin!.sessionId,
      {
        ipAddress: req.ip,
        userAgent: req.get("user-agent") || undefined,
      }
    );
    clearSuperAdminAuthCookie(res);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}


export async function superAdminOverviewController(
  req: SuperAdminRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const overview = await getPlatformOverview(req.superAdmin!.identityId);
    return res.status(200).json({ success: true, ...overview });
  } catch (err) {
    next(err);
  }
}