import { Router } from "express";
import { requireTenantAuth } from "../tenantAuth.middleware";
import { requireTenantRole } from "../tenantRbac.middleware";
import {
  acceptInvitationController,
  createInvitationController,
} from "./invitations.controller";

const router = Router();

router.post(
  "/",
  requireTenantAuth,
  requireTenantRole(["college_admin", "tpo"]),
  createInvitationController
);
router.post("/accept", acceptInvitationController);

export default router;