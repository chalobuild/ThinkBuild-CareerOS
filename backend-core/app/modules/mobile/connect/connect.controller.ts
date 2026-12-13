import type { NextFunction, Response } from "express";
import type { TenantAuthRequest } from "../../auth/tenantAuth.middleware";
import {
  createConnectionRequest,
  createRequestSchema,
  getAlumniConnectDashboard,
  getFlaggedConnectionDetail,
  getThreadMessages,
  listFlaggedConnections,
  listMentorsForStudent,
  listStudentThreads,
  offerMentorshipSession,
  offerSessionSchema,
  resolveFlaggedConnection,
  resolveFlagSchema,
  respondRequestSchema,
  respondSessionSchema,
  respondToConnectionRequest,
  respondToMentorshipSession,
  sendMessageSchema,
  sendThreadMessage,
  updateAlumniAvailability,
  updateAlumniAvailabilitySchema,
} from "./connect.service";

export async function listMentorsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await listMentorsForStudent({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      search: (req.query.search as string | undefined) || undefined,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createConnectionRequestController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = createRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await createConnectionRequest({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listStudentThreadsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await listStudentThreads({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getThreadMessagesController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getThreadMessages({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      threadId: String(req.params.threadId),
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function sendThreadMessageController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = sendMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await sendThreadMessage({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      threadId: String(req.params.threadId),
      body: parsed.data.body,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function offerMentorshipSessionController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = offerSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await offerMentorshipSession({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      threadId: String(req.params.threadId),
      data: parsed.data,
    });
    return res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function respondToMentorshipSessionController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = respondSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await respondToMentorshipSession({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      sessionId: String(req.params.sessionId),
      status: parsed.data.status,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAlumniConnectDashboardController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getAlumniConnectDashboard({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateAlumniAvailabilityController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = updateAlumniAvailabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await updateAlumniAvailability({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function respondToConnectionRequestController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = respondRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await respondToConnectionRequest({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      requestId: String(req.params.requestId),
      action: parsed.data.action,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listFlaggedConnectionsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const statusParam = req.query.status as string | undefined;
    const status =
      statusParam === "open" || statusParam === "resolved" ? statusParam : undefined;
    const data = await listFlaggedConnections({
      collegeId: req.auth.collegeId,
      status,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getFlaggedConnectionDetailController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const data = await getFlaggedConnectionDetail({
      collegeId: req.auth.collegeId,
      flagId: String(req.params.flagId),
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function resolveFlaggedConnectionController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = resolveFlagSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }
    const data = await resolveFlaggedConnection({
      collegeId: req.auth.collegeId,
      flagId: String(req.params.flagId),
      action: parsed.data.action,
      note: parsed.data.note,
      reviewerIdentityId: req.auth.identityId,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
