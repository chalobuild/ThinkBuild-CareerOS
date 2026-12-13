import { Router } from "express";
import multer from "multer";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  analyzeResumeStudioController,
  chatResumeStudioController,
  ingestResumeStudioController,
  listResumeStudioSessionsController,
  saveResumeDocumentController,
  startNewResumeChatController,
  updateResumeStudioController,
} from "./resumeStudio.controller";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = Router();
router.use(requireTenantAuth);

router.get("/resume-studio/sessions", listResumeStudioSessionsController);
router.post("/resume-studio/sessions", startNewResumeChatController);
router.post("/resume-studio/ingest", upload.single("file"), ingestResumeStudioController);
router.post("/resume-studio/analyze", analyzeResumeStudioController);
router.post("/resume-studio/chat", chatResumeStudioController);
router.post("/resume-studio/updates", updateResumeStudioController);
router.put("/resume-studio/document", saveResumeDocumentController);

export default router;
