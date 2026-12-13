import { Router } from "express";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  applyToJobController,
  getMobileJobDetailController,
  listMobileJobsController,
  toggleSaveJobController,
} from "./jobs.controller";

const router = Router();

router.use(requireTenantAuth);

router.get("/jobs", listMobileJobsController);
router.get("/jobs/:jobId", getMobileJobDetailController);
router.post("/jobs/:jobId/save", toggleSaveJobController);
router.post("/jobs/:jobId/apply", applyToJobController);

export default router;
