import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import {
  getAcademicsRecords,
  getMobileProfile,
  getSkillsMatrix,
  updateMobileProfile,
  updateProfileSchema,
} from "./profile.service";

export async function getMobileProfileController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getMobileProfile({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateMobileProfileController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await updateMobileProfile({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getSkillsMatrixController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getSkillsMatrix({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAcademicsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getAcademicsRecords({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
