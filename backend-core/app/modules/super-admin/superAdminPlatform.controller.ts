import { Request, Response, NextFunction } from "express";
import type { SuperAdminRequest } from "./auth/superAdminAuth.middleware";
import * as sa from "./superAdmin.service";
import {
  getTenantAiQuotaAndUsage,
  updateTenantAiQuota,
  updateTenantAiQuotaSchema,
} from "../ai/tenantAiQuota.service";

const handle =
  (fn: (req: SuperAdminRequest, res: Response) => Promise<unknown>) =>
  async (req: SuperAdminRequest, res: Response, next: NextFunction) => {
    try {
      const data = await fn(req, res);
      if (!res.headersSent) {
        return res.status(200).json({ success: true, data });
      }
    } catch (err) {
      next(err);
    }
  };

// ── Colleges & Onboarding ─────────────────────────────────────────────────────
export const listCollegesCtrl = handle((req) =>
  sa.listColleges({
    search: req.query.search as string | undefined,
    status: req.query.status as string | undefined,
  })
);
export const getCollegeCtrl = handle((req) =>
  sa.getCollegeDetails(req.params.collegeId as string)
);
export const updateCollegeStatusCtrl = handle((req) =>
  sa.updateCollegeStatus(req.params.collegeId as string, req.body?.status)
);

export const listOnboardingCtrl = handle(() => sa.listOnboardingRequests());
export const submitOnboardingCtrl = handle((req) =>
  sa.submitOnboardingRequest(req.body)
);
export const approveOnboardingCtrl = handle((req) =>
  sa.approveOnboardingRequest(req.params.collegeId as string)
);
export const rejectOnboardingCtrl = handle((req) =>
  sa.rejectOnboardingRequest(req.params.collegeId as string, req.body?.reason)
);

// ── Infrastructure ────────────────────────────────────────────────────────────
export const listClustersCtrl = handle(() => sa.listDatabaseClusters());
export const createClusterCtrl = handle((req) => sa.createDatabaseCluster(req.body));
export const updateClusterStatusCtrl = handle((req) =>
  sa.updateClusterStatus(req.params.clusterId as string, req.body?.status)
);

export const listDatabasesCtrl = handle(() => sa.listTenantDatabases());
export const triggerMigrationCtrl = handle((req) =>
  sa.triggerTenantMigration(req.params.collegeId as string)
);

export const listJobsCtrl = handle((req) =>
  sa.listProvisioningJobs(Number(req.query.limit || 50))
);
export const getJobCtrl = handle((req) =>
  sa.getJobDetails(req.params.jobId as string)
);
export const retryJobCtrl = handle((req) =>
  sa.retryProvisioningJob(req.params.jobId as string)
);

export const listOutboxCtrl = handle((req) =>
  sa.listOutboxEvents(Number(req.query.limit || 50))
);
export const replayOutboxCtrl = handle((req) =>
  sa.replayOutboxEvent(req.params.eventId as string | undefined)
);

// ── People & RBAC ─────────────────────────────────────────────────────────────
export const listIdentitiesCtrl = handle((req) =>
  sa.listIdentities(Number(req.query.limit || 50))
);
export const lookupIdentityCtrl = handle((req) =>
  sa.lookupIdentityByExactEmail(req.query.email as string)
);
export const updateIdentityStatusCtrl = handle((req) =>
  sa.updateIdentityStatus(req.params.identityId as string, req.body?.status)
);

export const listTeamCtrl = handle(() => sa.listPlatformTeam());
export const createAdminCtrl = handle((req) =>
  sa.createAdminByEmail(req.body, req.superAdmin!.identityId)
);
export const updateOperatorStatusCtrl = handle((req) =>
  sa.updateOperatorStatus(req.params.identityId as string, req.body?.status)
);

export const listRolesCtrl = handle(() => sa.listPlatformRoles());
export const listPermissionsCtrl = handle(() => sa.listPlatformPermissions());
export const assignRoleCtrl = handle((req) =>
  sa.assignRoleToOperator(
    req.params.identityId as string,
    req.body?.roleCode,
    req.superAdmin!.identityId
  )
);

// ── Security & Support ────────────────────────────────────────────────────────
export const listSessionsCtrl = handle(() => sa.listPlatformSessions());
export const revokeSessionCtrl = handle((req) =>
  sa.revokePlatformSession(req.params.sessionId as string)
);
export const revokeAllOperatorSessionsCtrl = handle((req) =>
  sa.revokeAllOperatorSessions(req.params.identityId as string)
);

export const listInvitationsCtrl = handle(() => sa.listInvitations());
export const createSaInvitationCtrl = handle((req) => sa.createInvitation(req.body));
export const resendSaInvitationCtrl = handle((req) =>
  sa.resendInvitation(
    req.params.invitationId as string,
    req.body?.expiresInDays ? Number(req.body.expiresInDays) : 7
  )
);
export const revokeSaInvitationCtrl = handle((req) =>
  sa.revokeInvitation(req.params.invitationId as string)
);

export const listChallengesCtrl = handle((req) =>
  sa.listAuthChallenges(Number(req.query.limit || 50))
);
export const listOauthAttemptsCtrl = handle((req) =>
  sa.listOauthAttempts(Number(req.query.limit || 50))
);

export const listAuditLogsCtrl = handle((req) =>
  sa.listAuthAuditLogs({
    collegeId: req.query.collegeId as string | undefined,
    eventType: req.query.eventType as string | undefined,
    correlationId: req.query.correlationId as string | undefined,
    limit: req.query.limit ? Number(req.query.limit) : 50,
  })
);
export const exportAuditLogsCsvCtrl = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const csv = await sa.exportAuthAuditLogsCsv({
      collegeId: req.query.collegeId as string | undefined,
      eventType: req.query.eventType as string | undefined,
      correlationId: req.query.correlationId as string | undefined,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=auth-audit-logs.csv");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
};

export const listSupportGrantsCtrl = handle(() => sa.listSupportGrants());
export const createSupportGrantCtrl = handle((req) => sa.createSupportGrant(req.body));
export const approveSupportGrantCtrl = handle((req) =>
  sa.approveSupportGrant(req.params.grantId as string, req.superAdmin!.identityId)
);
export const revokeSupportGrantCtrl = handle((req) =>
  sa.revokeSupportGrant(req.params.grantId as string)
);

// ── AI Model Pricing ──────────────────────────────────────────────────────────
export const listAiPricingCtrl = handle(() => sa.listAiModelPricing());
export const createAiPricingCtrl = handle((req) => sa.createAiModelPricingVersion(req.body));
export const retireAiPricingCtrl = handle((req) =>
  sa.retireAiModelPricing(req.params.pricingId as string)
);

// ── Tenant AI Quota & Monitoring ──────────────────────────────────────────────
export const getTenantAiQuotaCtrl = handle((req) =>
  getTenantAiQuotaAndUsage(req.params.collegeId as string)
);
export const updateTenantAiQuotaCtrl = handle((req) => {
  const parsed = updateTenantAiQuotaSchema.parse(req.body);
  return updateTenantAiQuota(req.params.collegeId as string, parsed);
});
