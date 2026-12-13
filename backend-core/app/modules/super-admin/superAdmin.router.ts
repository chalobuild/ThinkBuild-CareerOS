import { Router } from "express";
import { requireSuperAdmin } from "./auth/superAdminAuth.middleware";
import {
  superAdminEnrollMfaController,
  superAdminLoginController,
  superAdminLogoutController,
  superAdminMeController,
  superAdminOverviewController,
  superAdminVerifyMfaController,
} from "./superAdmin.controller";
import * as p from "./superAdminPlatform.controller";

const router = Router();
const guard = requireSuperAdmin(true);

router.post("/auth/login", superAdminLoginController);
router.post('/auth/mfa/enroll', requireSuperAdmin(false), superAdminEnrollMfaController);
router.post('/auth/mfa/verify', requireSuperAdmin(false), superAdminVerifyMfaController);
router.get('/auth/me', requireSuperAdmin(false), superAdminMeController);
router.post('/auth/logout', requireSuperAdmin(false), superAdminLogoutController);

router.get('/overview', guard, superAdminOverviewController);

// Colleges & Onboarding
router.get("/colleges", guard, p.listCollegesCtrl);
router.get("/colleges/:collegeId", guard, p.getCollegeCtrl);
router.patch("/colleges/:collegeId/status", guard, p.updateCollegeStatusCtrl);
router.get("/onboarding-requests", guard, p.listOnboardingCtrl);
router.post("/onboarding-requests", guard, p.submitOnboardingCtrl);
router.post("/onboarding-requests/:collegeId/approve", guard, p.approveOnboardingCtrl);
router.post("/onboarding-requests/:collegeId/reject", guard, p.rejectOnboardingCtrl);

// Infrastructure
router.get("/clusters", guard, p.listClustersCtrl);
router.post("/clusters", guard, p.createClusterCtrl);
router.patch("/clusters/:clusterId/status", guard, p.updateClusterStatusCtrl);
router.get("/databases", guard, p.listDatabasesCtrl);
router.post("/databases/:collegeId/migrate", guard, p.triggerMigrationCtrl);
router.get("/provisioning-jobs", guard, p.listJobsCtrl);
router.get("/provisioning-jobs/:jobId", guard, p.getJobCtrl);
router.post("/provisioning-jobs/:jobId/retry", guard, p.retryJobCtrl);
router.get("/outbox", guard, p.listOutboxCtrl);
router.post("/outbox/replay", guard, p.replayOutboxCtrl);
router.post("/outbox/:eventId/replay", guard, p.replayOutboxCtrl);

// People & RBAC
router.get("/identities", guard, p.listIdentitiesCtrl);
router.get("/identities/lookup", guard, p.lookupIdentityCtrl);
router.patch("/identities/:identityId/status", guard, p.updateIdentityStatusCtrl);
router.get("/team", guard, p.listTeamCtrl);
router.post("/team", guard, p.createAdminCtrl);
router.patch("/team/:identityId/status", guard, p.updateOperatorStatusCtrl);
router.get("/roles", guard, p.listRolesCtrl);
router.get("/permissions", guard, p.listPermissionsCtrl);
router.post("/team/:identityId/roles", guard, p.assignRoleCtrl);

// Security & Support
router.get("/sessions", guard, p.listSessionsCtrl);
router.post("/sessions/:sessionId/revoke", guard, p.revokeSessionCtrl);
router.post("/team/:identityId/sessions/revoke-all", guard, p.revokeAllOperatorSessionsCtrl);
router.get("/invitations", guard, p.listInvitationsCtrl);
router.post("/invitations", guard, p.createSaInvitationCtrl);
router.post("/invitations/:invitationId/resend", guard, p.resendSaInvitationCtrl);
router.post("/invitations/:invitationId/revoke", guard, p.revokeSaInvitationCtrl);
router.get("/challenges", guard, p.listChallengesCtrl);
router.get("/oauth-attempts", guard, p.listOauthAttemptsCtrl);
router.get("/audit-logs", guard, p.listAuditLogsCtrl);
router.get("/audit-logs/export", guard, p.exportAuditLogsCsvCtrl);
router.get("/support-grants", guard, p.listSupportGrantsCtrl);
router.post("/support-grants", guard, p.createSupportGrantCtrl);
router.post("/support-grants/:grantId/approve", guard, p.approveSupportGrantCtrl);
router.post("/support-grants/:grantId/revoke", guard, p.revokeSupportGrantCtrl);

// AI Model Pricing
router.get("/ai-pricing", guard, p.listAiPricingCtrl);
router.post("/ai-pricing", guard, p.createAiPricingCtrl);
router.post("/ai-pricing/:pricingId/retire", guard, p.retireAiPricingCtrl);

// Tenant AI Quota & Usage Monitoring
router.get("/colleges/:collegeId/ai-quota", guard, p.getTenantAiQuotaCtrl);
router.put("/colleges/:collegeId/ai-quota", guard, p.updateTenantAiQuotaCtrl);

export default router;