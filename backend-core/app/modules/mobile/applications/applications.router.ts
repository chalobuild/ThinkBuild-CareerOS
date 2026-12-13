import { Router } from "express";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  getApplicationsController,
  getRewardsController,
  submitOffCampusController,
  verifyOffCampusController,
} from "./applications.controller";

const router = Router();

router.use(requireTenantAuth);

router.get("/applications", getApplicationsController);
router.post("/applications/off-campus", submitOffCampusController);
router.get("/rewards", getRewardsController);
router.post("/tpo/off-campus/:id/verify", verifyOffCampusController);

export default router;
