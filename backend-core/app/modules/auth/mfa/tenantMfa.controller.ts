import { Response, NextFunction } from "express";
import type { TenantAuthRequest } from "../tenantAuth.middleware";
import {
  enrollTenantMfa,
  verifyTenantMfaAndUpgradeSession,
} from "./tenantMfa.service";

export async function enrollTenantMfaController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await enrollTenantMfa(
      req.auth!.identityId,
      req.body?.label || req.auth!.identityId
    );
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function verifyTenantMfaController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await verifyTenantMfaAndUpgradeSession({
      identityId: req.auth!.identityId,
      sessionId: req.auth!.sessionId,
      collegeId: req.auth!.collegeId,
      tenantUserId: req.auth!.tenantUserId,
      authMethod: req.auth!.authMethod,
      code: req.body?.code,
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || undefined,
    });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}
