import { Router } from "express";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  getAcademicsController,
  getMobileProfileController,
  getSkillsMatrixController,
  updateMobileProfileController,
} from "./profile.controller";

const router = Router();

router.use(requireTenantAuth);

router.get("/profile", getMobileProfileController);
router.patch("/profile", updateMobileProfileController);
router.get("/skills-matrix", getSkillsMatrixController);
router.get("/academics", getAcademicsController);

export default router;
