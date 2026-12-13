// app/modules/ai/ai.router.ts
import { Router } from "express";
import { requireTenantAuth } from "../auth/tenantAuth.middleware";
import {
  generateAiController,
  getAiQuotaController,
  resumeSuggestionAgentController,
} from "./ai.controller";

const router = Router();
router.use(requireTenantAuth);

router.get("/quota", getAiQuotaController);
router.post("/generate", generateAiController);
router.post("/agents/resume-suggestions", resumeSuggestionAgentController);

export default router;