import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import { getStudentHomeSummary } from "./home.service";

export async function getMobileHomeController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const data = await getStudentHomeSummary({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCareerReadinessController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const summary = await getStudentHomeSummary({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });

    return res.status(200).json({
      success: true,
      data: summary.readiness,
    });
  } catch (err) {
    next(err);
  }
}
