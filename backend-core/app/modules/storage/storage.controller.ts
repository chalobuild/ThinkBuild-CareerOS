import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { config } from "../../config/config";
import type { TenantAuthRequest } from "../auth/tenantAuth.middleware";
import { uploadFileToStorage, verifyLocalStorageKey } from "./storage.service";

export async function serveLocalFileController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (config.APP_ENV !== "local") {
      return res.status(404).json({ success: false, error: "Not available" });
    }

    const rawPath = req.path.replace(/^\/+/, "");
    const slashIdx = rawPath.indexOf("/");
    const sig = slashIdx > 0 ? rawPath.slice(0, slashIdx) : "";
    const key = slashIdx > 0 ? rawPath.slice(slashIdx + 1) : "";
    if (!key || !sig || !verifyLocalStorageKey(key, sig)) {
      return res.status(403).json({ success: false, error: "Invalid file signature" });
    }

    const rootDir = path.resolve(config.LOCAL_UPLOAD_DIR);
    const absPath = path.resolve(rootDir, key);
    if (!absPath.startsWith(rootDir + path.sep)) {
      return res.status(403).json({ success: false, error: "Invalid file path" });
    }

    return res.sendFile(absPath);
  } catch (err) {
    next(err);
  }
}

export async function uploadFileController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: "file is required" });
    }

    const folder =
      typeof req.body?.folder === "string" && req.body.folder.trim()
        ? req.body.folder.trim()
        : "general";

    const result = await uploadFileToStorage({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      collegeId: req.auth.collegeId,
      userId: req.auth.tenantUserId,
      folder,
    });

    return res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
