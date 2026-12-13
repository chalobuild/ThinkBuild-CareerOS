import { Router } from "express";
import { requireTenantAuth } from "../../auth/tenantAuth.middleware";
import {
  createConnectionRequestController,
  getAlumniConnectDashboardController,
  getFlaggedConnectionDetailController,
  getThreadMessagesController,
  listFlaggedConnectionsController,
  listMentorsController,
  listStudentThreadsController,
  offerMentorshipSessionController,
  resolveFlaggedConnectionController,
  respondToConnectionRequestController,
  respondToMentorshipSessionController,
  sendThreadMessageController,
  updateAlumniAvailabilityController,
} from "./connect.controller";

const router = Router();

router.use(requireTenantAuth);

// Student Connect
router.get("/connect/mentors", listMentorsController);
router.post("/connect/requests", createConnectionRequestController);
router.get("/connect/threads", listStudentThreadsController);
router.get("/connect/threads/:threadId/messages", getThreadMessagesController);
router.post("/connect/threads/:threadId/messages", sendThreadMessageController);
router.post("/connect/threads/:threadId/sessions", offerMentorshipSessionController);
router.post("/connect/sessions/:sessionId/respond", respondToMentorshipSessionController);

// Alumni Connect
router.get("/alumni/connect", getAlumniConnectDashboardController);
router.patch("/alumni/availability", updateAlumniAvailabilityController);
router.post("/alumni/requests/:requestId/respond", respondToConnectionRequestController);

// TPO Flagged Connections Moderation
router.get("/tpo/flagged-connections", listFlaggedConnectionsController);
router.get("/tpo/flagged-connections/:flagId", getFlaggedConnectionDetailController);
router.post("/tpo/flagged-connections/:flagId/resolve", resolveFlaggedConnectionController);

export default router;
