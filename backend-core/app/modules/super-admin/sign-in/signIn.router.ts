import { Router } from "express";
import {
  addCollegeDomainController,
  listCollegeDomainController,
  revokeCollegeDomainController,
  verifyCollegeDomainController,
} from "./controllers/domain.controller";
import {
  createSsoProviderController,
  getSsoProviders,
  updateSso,
} from "./controllers/sso.controller";

const router = Router();

router.get("/domains", listCollegeDomainController);
router.post("/domains", addCollegeDomainController);
router.post("/domains/:domainId/verify", verifyCollegeDomainController);
router.post("/domains/:domainId/revoke", revokeCollegeDomainController);

router.get("/sso/providers", getSsoProviders);
router.post("/sso/providers", createSsoProviderController);
router.patch("/sso/policies/:policyId", updateSso);

export default router;
