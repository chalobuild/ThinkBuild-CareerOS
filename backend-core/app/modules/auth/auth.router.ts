import { Router } from "express";
import {
  loginController,
  logoutController,
  meController,
  refreshTokenController,
  switchTenantController,
} from "./passwordAuth.controller";
import {
  enrollTenantMfaController,
  verifyTenantMfaController,
} from "./mfa/tenantMfa.controller";
import { requireTenantAuth } from "./tenantAuth.middleware";

const router = Router();

router.post("/login", loginController);
router.post("/refresh", refreshTokenController);
router.post("/logout", requireTenantAuth, logoutController);
router.post("/switch-tenant", requireTenantAuth, switchTenantController);
router.get("/me", requireTenantAuth, meController);
router.post("/mfa/enroll", requireTenantAuth, enrollTenantMfaController);
router.post("/mfa/verify", requireTenantAuth, verifyTenantMfaController);

export default router;