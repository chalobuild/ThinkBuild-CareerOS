import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import {
  applyJobSchema,
  applyToJob,
  getMobileJobDetail,
  listMobileJobs,
  toggleSaveJob,
} from "./jobs.service";

export async function listMobileJobsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await listMobileJobs({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      category: (req.query.category as string | undefined) || undefined,
      search: (req.query.search as string | undefined) || undefined,
      onlyEligible: req.query.onlyEligible === "true",
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getMobileJobDetailController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getMobileJobDetail({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      jobId: String(req.params.jobId),
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function toggleSaveJobController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await toggleSaveJob({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      jobId: String(req.params.jobId),
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function applyToJobController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = applyJobSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await applyToJob({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      jobId: String(req.params.jobId),
      data: parsed.data,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
