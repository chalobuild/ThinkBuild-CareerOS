import { Router } from "express";
import multer from "multer";
import { requireTenantAuth } from "../auth/tenantAuth.middleware";
import {
  serveLocalFileController,
  uploadFileController,
} from "./storage.controller";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = Router();

// Signed local-only file serving for ai-gateway HTTPFetcher in APP_ENV=local
router.use("/local", serveLocalFileController);

router.post("/upload", requireTenantAuth, upload.single("file"), uploadFileController);

export default router;
