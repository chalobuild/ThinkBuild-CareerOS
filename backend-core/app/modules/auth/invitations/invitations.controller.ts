import { Request, Response, NextFunction } from "express";
import type { TenantAuthRequest } from "../tenantAuth.middleware";
import {
  acceptCollegeInvitation,
  createCollegeInvitation,
} from "./invitations.service";

export async function createInvitationController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const collegeId = req.auth?.collegeId || (req.body?.collegeId as string | undefined);
    if (!collegeId) {
      return res.status(400).json({ success: false, error: "collegeId is required" });
    }

    const result = await createCollegeInvitation({
      ...req.body,
      collegeId,
      invitedByIdentityId: req.auth?.identityId ?? null,
    });
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function acceptInvitationController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await acceptCollegeInvitation(req.body);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}