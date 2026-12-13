import type { Kysely } from "kysely";

import type { PlatformDatabase } from "../../database";
import { databaseClusterService } from "./infrastructure/dbCluster.service";
import { createCollegeDatabaseService } from "./infrastructure/collegeDatabase.service";
import { createCollegesService } from "./colleges/colleges.service";
import { createIdentitiesService } from "./identity/identities.service";
import { createIdentityTenantsService } from "./identity/identityTenants.service";
import { createPlatformPermissionsService } from "./rbac/platformPermission.service";
import { createPlatformRolesService } from "./rbac/platformRole.service";
import { createAiModelPricesService } from "./system/aiModelPrices.service";
import { createAuthAuditLogsService } from "./auth/authAuditLogs.service";
import { createAuthChallengesService } from "./auth/authChallenges.service";
import { createAuthProvidersService } from "./auth/authProviders.service";
import { createAuthSessionsService } from "./auth/authSessions.service";
import { createCollegeDomainsService } from "./colleges/collegeDomains.service";
import { createCollegeSsoAllowedDomainsService } from "./colleges/collegeSsoAllowedDomains.service";
import { createCollegeSsoPoliciesService } from "./colleges/collegeSsoPolicies.service";
import { createIdentityCredentialsService } from "./identity/identityCredentials.service";
import { createIdentityIdentifiersService } from "./identity/identityIdentifiers.service";
import { createIdentityProvidersService } from "./identity/identityProviders.service";
import { createInvitationsService } from "./identity/invitations.service";
import { createMfaMethodsService } from "./auth/mfaMethods.service";
import { createMfaRecoveryCodesService } from "./auth/mfaRecoveryCodes.service";
import { createOauthLoginAttemptsService } from "./auth/oauthLoginAttempts.service";
import { createPlatformOutboxService } from "./system/platformOutbox.service";
import { createPlatformRolePermissionsService } from "./rbac/platformRolePermissions.service";
import { createPlatformUserRolesService } from "./rbac/platformUserRoles.service";
import { createPlatformUsersService } from "./identity/platformUsers.service";
import { createRefreshTokensService } from "./auth/refreshTokens.service";
import { createTenantAccessGrantsService } from "./infrastructure/tenantAccessGrants.service";
import { createTenantProvisioningJobsService } from "./infrastructure/tenantProvisioningJobs.service";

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
