import { Router } from "express";
import {
  discoverTenantByDomainController,
  exchangeMobileSsoController,
  oidcCallbackController,
  selectTenantAfterOidcController,
  startOidcController,
} from "./sso.controller";

const router = Router();

router.post("/discover", discoverTenantByDomainController);
router.get("/discover", discoverTenantByDomainController);
router.post("/select-tenant", selectTenantAfterOidcController);
router.post("/mobile/exchange", exchangeMobileSsoController);
router.get("/oidc/start", startOidcController);
router.get("/oidc/callback", oidcCallbackController);
router.get("/:providerCode/start", startOidcController);
router.get("/:providerCode/callback", oidcCallbackController);

export default router;
