import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import {
  analyzeResumeStudioSchema,
  applyResumeStudioUpdate,
  chatResumeStudioSchema,
  chatWithIngestedResume,
  ingestAndAnalyzeResume,
  listResumeStudioSessions,
  saveResumeDocumentSchema,
  saveResumeStudioDocument,
  startNewResumeChat,
  updateResumeStudioSchema,
} from "./resumeStudio.service";

export async function ingestResumeStudioController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const file = req.file;
    const resumeUri =
      typeof req.body?.resumeUri === "string" ? req.body.resumeUri.trim() : undefined;
    const resumeText =
      typeof req.body?.resumeText === "string" ? req.body.resumeText.trim() : undefined;
    const jobDescription =
      typeof req.body?.jobDescription === "string"
        ? req.body.jobDescription.trim()
        : undefined;
    const query =
      typeof req.body?.query === "string" ? req.body.query.trim() : undefined;

    if (!file && !resumeUri && !resumeText) {
      return res.status(400).json({
        success: false,
        error: "file, resumeUri, or resumeText is required",
      });
    }

    const data = await ingestAndAnalyzeResume({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      file: file
        ? {
            buffer: file.buffer,
            originalname: file.originalname,
            mimetype: file.mimetype,
          }
        : undefined,
      resumeUri,
      resumeText,
      jobDescription,
      query,
      includeAtsReview: req.body?.includeAtsReview !== "false",
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function analyzeResumeStudioController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const parsed = analyzeResumeStudioSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const data = await ingestAndAnalyzeResume({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      resumeUri: parsed.data.resumeUri,
      resumeText: parsed.data.resumeText,
      jobDescription: parsed.data.jobDescription,
      query: parsed.data.query,
      includeAtsReview: parsed.data.includeAtsReview,
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function chatResumeStudioController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const parsed = chatResumeStudioSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const data = await chatWithIngestedResume({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateResumeStudioController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const parsed = updateResumeStudioSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const data = applyResumeStudioUpdate({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export function listResumeStudioSessionsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const data = listResumeStudioSessions({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export function startNewResumeChatController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const sourceConversationId =
      typeof req.body?.sourceConversationId === "string"
        ? req.body.sourceConversationId.trim()
        : undefined;

    const data = startNewResumeChat({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      sourceConversationId,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export function saveResumeDocumentController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const parsed = saveResumeDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const data = saveResumeStudioDocument({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
