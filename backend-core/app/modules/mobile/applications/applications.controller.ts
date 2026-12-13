import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import {
  getStudentApplicationsAndRewards,
  submitOffCampusApplication,
  submitOffCampusSchema,
  verifyOffCampusSchema,
  verifyOffCampusSubmission,
} from "./applications.service";

export async function getApplicationsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getStudentApplicationsAndRewards({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getRewardsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const summary = await getStudentApplicationsAndRewards({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({
      success: true,
      data: {
        rewardPoints: summary.rewardPoints,
        offCampusCount: summary.offCampusCount,
        rewards: summary.rewards,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitOffCampusController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = submitOffCampusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await submitOffCampusApplication({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function verifyOffCampusController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = verifyOffCampusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await verifyOffCampusSubmission({
      collegeId: req.auth.collegeId,
      reviewerUserId: req.auth.tenantUserId,
      jobDescriptionId: String(req.params.id),
      decision: parsed.data.decision,
      notes: parsed.data.notes,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
