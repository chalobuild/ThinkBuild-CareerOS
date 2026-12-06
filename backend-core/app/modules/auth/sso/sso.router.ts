import { Router } from "express";
import {
  discoverTenantByDomainController,
  oidcCallbackController,
  startOidcController,
} from "./sso.controller";

const router = Router();

router.post("/discover", discoverTenantByDomainController);
router.get("/discover", discoverTenantByDomainController);
router.get("/oidc/start", startOidcController);
router.get("/oidc/callback", oidcCallbackController);
router.get("/:providerCode/start", startOidcController);
router.get("/:providerCode/callback", oidcCallbackController);

export default router;
