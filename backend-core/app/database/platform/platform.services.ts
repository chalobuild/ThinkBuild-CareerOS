import type { Kysely } from "kysely";

import type { PlatformDatabase } from "..";
import { databaseClusterService } from "./services/dbCluster.service";
import { createCollegeDatabaseService } from "./services/collegeDatabase.service";
import { createCollegesService } from "./services/colleges.service";
import { createIdentitiesService } from "./services/identities.service";
import { createIdentityTenantsService } from "./services/identityTenants.service";
import { createPlatformPermissionsService } from "./services/platformPermission.service";
import { createPlatformRolesService } from "./services/platformRole.service";
import { createAiModelPricesService } from "./services/aiModelPrices.service";
import { createAuthAuditLogsService } from "./services/authAuditLogs.service";
import { createAuthChallengesService } from "./services/authChallenges.service";
import { createAuthProvidersService } from "./services/authProviders.service";
import { createAuthSessionsService } from "./services/authSessions.service";
import { createCollegeDomainsService } from "./services/collegeDomains.service";
import { createCollegeSsoAllowedDomainsService } from "./services/collegeSsoAllowedDomains.service";
import { createCollegeSsoPoliciesService } from "./services/collegeSsoPolicies.service";
import { createIdentityCredentialsService } from "./services/identityCredentials.service";
import { createIdentityIdentifiersService } from "./services/identityIdentifiers.service";
import { createIdentityProvidersService } from "./services/identityProviders.service";
import { createInvitationsService } from "./services/invitations.service";
import { createMfaMethodsService } from "./services/mfaMethods.service";
import { createMfaRecoveryCodesService } from "./services/mfaRecoveryCodes.service";
import { createOauthLoginAttemptsService } from "./services/oauthLoginAttempts.service";
import { createPlatformOutboxService } from "./services/platformOutbox.service";
import { createPlatformRolePermissionsService } from "./services/platformRolePermissions.service";
import { createPlatformUserRolesService } from "./services/platformUserRoles.service";
import { createPlatformUsersService } from "./services/platformUsers.service";
import { createRefreshTokensService } from "./services/refreshTokens.service";
import { createTenantAccessGrantsService } from "./services/tenantAccessGrants.service";
import { createTenantProvisioningJobsService } from "./services/tenantProvisioningJobs.service";

export function createPlatformServices(db: Kysely<PlatformDatabase>) {
  return {
    colleges: createCollegesService(db),
    databaseClusters: databaseClusterService(db),
    collegeDatabases: createCollegeDatabaseService(db),
    collegeDomains: createCollegeDomainsService(db),
    authProviders: createAuthProvidersService(db),
    collegeSsoPolicies: createCollegeSsoPoliciesService(db),
    collegeSsoAllowedDomains: createCollegeSsoAllowedDomainsService(db),
    identities: createIdentitiesService(db),
    platformUsers: createPlatformUsersService(db),
    identityIdentifiers: createIdentityIdentifiersService(db),
    identityCredentials: createIdentityCredentialsService(db),
    identityProviders: createIdentityProvidersService(db),
    identityTenants: createIdentityTenantsService(db),
    platformRoles: createPlatformRolesService(db),
    platformPermissions: createPlatformPermissionsService(db),
    platformRolePermissions: createPlatformRolePermissionsService(db),
    platformUserRoles: createPlatformUserRolesService(db),
    tenantAccessGrants: createTenantAccessGrantsService(db),
    authSessions: createAuthSessionsService(db),
    refreshTokens: createRefreshTokensService(db),
    mfaMethods: createMfaMethodsService(db),
    mfaRecoveryCodes: createMfaRecoveryCodesService(db),
    authChallenges: createAuthChallengesService(db),
    oauthLoginAttempts: createOauthLoginAttemptsService(db),
    invitations: createInvitationsService(db),
    authAuditLogs: createAuthAuditLogsService(db),
    tenantProvisioningJobs: createTenantProvisioningJobsService(db),
    platformOutbox: createPlatformOutboxService(db),
    aiModelPrices: createAiModelPricesService(db),
  };
}

export type PlatformServices = ReturnType<typeof createPlatformServices>;
