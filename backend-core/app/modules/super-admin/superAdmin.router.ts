import { Router } from "express";
import { requireSuperAdmin } from "./auth/superAdminAuth.middleware";
import {
  superAdminEnrollMfaController,
  superAdminLoginController,
  superAdminLogoutController,
  superAdminMeController,
  superAdminOverviewController,
  superAdminVerifyMfaController,
} from "./superAdmin.controller";

const router = Router();

router.post("/auth/login", superAdminLoginController);
router.post('/auth/mfa/enroll', requireSuperAdmin(false), superAdminEnrollMfaController);
router.post('/auth/mfa/verify', requireSuperAdmin(false), superAdminVerifyMfaController);
router.get('/auth/me', requireSuperAdmin(false), superAdminMeController);
router.post('/auth/logout', requireSuperAdmin(false), superAdminLogoutController);


router.get('/overview', requireSuperAdmin(true), superAdminOverviewController);


export default router;