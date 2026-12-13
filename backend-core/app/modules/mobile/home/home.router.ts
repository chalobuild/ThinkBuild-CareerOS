import { Router } from "express";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  getCareerReadinessController,
  getMobileHomeController,
} from "./home.controller";

const router = Router();

router.use(requireTenantAuth);

router.get("/home", getMobileHomeController);
router.get("/readiness", getCareerReadinessController);

export default router;
