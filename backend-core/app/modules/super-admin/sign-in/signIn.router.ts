import { Router } from "express";
import {
  addCollegeDomainController,
  listCollegeDomainController,
  revokeCollegeDomainController,
  verifyCollegeDomainController,
} from "./controllers/domain.controller";
import {
  attachAllowedDomainController,
  createSsoProviderController,
  detachAllowedDomainController,
  getSsoProviders,
  updateSso,
} from "./controllers/sso.controller";
import { requireSuperAdmin } from "../auth/superAdminAuth.middleware";

const router = Router();
router.use(requireSuperAdmin(true));
router.get("/domains", listCollegeDomainController);
router.post("/domains", addCollegeDomainController);
router.post("/domains/:domainId/verify", verifyCollegeDomainController);
router.post("/domains/:domainId/revoke", revokeCollegeDomainController);

router.get("/sso/providers", getSsoProviders);
router.post("/sso/providers", createSsoProviderController);
router.patch("/sso/policies/:policyId", updateSso);
router.post("/sso/policies/:policyId/domains", attachAllowedDomainController);
router.delete("/sso/policies/:policyId/domains/:domainId", detachAllowedDomainController);

export default router;
