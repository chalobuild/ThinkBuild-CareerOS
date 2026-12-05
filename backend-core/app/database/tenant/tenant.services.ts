import type { Kysely } from "kysely";
import type { TenantDatabase } from "../../database/tenant";
import { createCollegeSettingsService } from "./services/collegeSettings.service";
import { createDepartmentsService } from "./services/departments.service";
import { createUsersService } from "./services/users.service";
import { createUserCategoriesService } from "./services/userCategories.service";
import { createUserCategoryAssignmentsService } from "./services/userCategoryAssignments.service";
import { createUserDepartmentMembershipsService } from "./services/userDepartmentMemberships.service";
import { createRolesService } from "./services/roles.service";
import { createPermissionsService } from "./services/permissions.service";
import { createRolePermissionsService } from "./services/rolePermissions.service";
import { createRoleAllowedCategoriesService } from "./services/roleAllowedCategories.service";
import { createRoleAllowedScopeTypesService } from "./services/roleAllowedScopeTypes.service";
import { createRoleDelegationsService } from "./services/roleDelegations.service";
import { createAuthorizationResourcesService } from "./services/authorizationResources.service";
import { createAuthorizationScopesService } from "./services/authorizationScopes.service";
import { createUserRoleAssignmentsService } from "./services/userRoleAssignments.service";
import { createUserInvitationsService } from "./services/userInvitations.service";
import { createInvitationCategoriesService } from "./services/invitationCategories.service";
import { createInvitationDepartmentsService } from "./services/invitationDepartments.service";
import { createInvitationRolesService } from "./services/invitationRoles.service";
import { createAuthorizationAuditLogsService } from "./services/authorizationAuditLogs.service";
import { createStudentProfilesService } from "./services/studentProfiles.service";
import { createStudentAcademicRecordsService } from "./services/studentAcademicRecords.service";
import { createSkillsService } from "./services/skills.service";
import { createStudentSkillsService } from "./services/studentSkills.service";
import { createAssessmentsService } from "./services/assessments.service";
import { createAssessmentSkillsService } from "./services/assessmentSkills.service";
import { createStudentAssessmentsService } from "./services/studentAssessments.service";
import { createStudentAssessmentResultsService } from "./services/studentAssessmentResults.service";
import { createStudentProjectsService } from "./services/studentProjects.service";
import { createStudentProjectSkillsService } from "./services/studentProjectSkills.service";
import { createStudentExperiencesService } from "./services/studentExperiences.service";
import { createStudentCertificationsService } from "./services/studentCertifications.service";
import { createStudentAchievementsService } from "./services/studentAchievements.service";
import { createStudentCareerPreferencesService } from "./services/studentCareerPreferences.service";
import { createStudentIntegrationsService } from "./services/studentIntegrations.service";
import { createStudentReadinessScoresService } from "./services/studentReadinessScores.service";
import { createStudentEvidenceService } from "./services/studentEvidence.service";
import { createVerificationRecordsService } from "./services/verificationRecords.service";
import { createStudentSkillEvidenceService } from "./services/studentSkillEvidence.service";
import { createStudentAiContextService } from "./services/studentAiContext.service";
import { createJobDescriptionsService } from "./services/jobDescriptions.service";
import { createResumeTemplatesService } from "./services/resumeTemplates.service";
import { createResumesService } from "./services/resumes.service";
import { createResumeVersionsService } from "./services/resumeVersions.service";
import { createResumeSectionsService } from "./services/resumeSections.service";
import { createResumeItemsService } from "./services/resumeItems.service";
import { createResumeItemEvidenceService } from "./services/resumeItemEvidence.service";
import { createAiConversationsService } from "./services/aiConversations.service";
import { createAiMessagesService } from "./services/aiMessages.service";
import { createAiMemoriesService } from "./services/aiMemories.service";
import { createAiContextSnapshotsService } from "./services/aiContextSnapshots.service";
import { createAiAgentRunsService } from "./services/aiAgentRuns.service";
import { createAiToolPermissionsService } from "./services/aiToolPermissions.service";
import { createAiToolCallsService } from "./services/aiToolCalls.service";
import { createAiEmbeddingsService } from "./services/aiEmbeddings.service";
import { createResumeTailoringSessionsService } from "./services/resumeTailoringSessions.service";
import { createResumeAtsEvaluationsService } from "./services/resumeAtsEvaluations.service";
import { createResumeAtsFindingsService } from "./services/resumeAtsFindings.service";
import { createResumeChangeRequestsService } from "./services/resumeChangeRequests.service";
import { createAiUsageLogsService } from "./services/aiUsageLogs.service";
import { createAiUsageLimitsService } from "./services/aiUsageLimits.service";
import { createAiUsageCountersService } from "./services/aiUsageCounters.service";
import { createAiUsageReservationsService } from "./services/aiUsageReservations.service";
import { createAiFeedbackService } from "./services/aiFeedback.service";
import { createAiSafetyEventsService } from "./services/aiSafetyEvents.service";
import { createAiDataAccessLogsService } from "./services/aiDataAccessLogs.service";
import { createAiBackgroundJobsService } from "./services/aiBackgroundJobs.service";
import { createTenantOutboxService } from "./services/tenantOutbox.service";

export function createTenantServices(db: Kysely<TenantDatabase>) {
  return {
    collegeSettings: createCollegeSettingsService(db),
    departments: createDepartmentsService(db),
    users: createUsersService(db),
    userCategories: createUserCategoriesService(db),
    userCategoryAssignments: createUserCategoryAssignmentsService(db),
    userDepartmentMemberships: createUserDepartmentMembershipsService(db),
    roles: createRolesService(db),
    permissions: createPermissionsService(db),
    rolePermissions: createRolePermissionsService(db),
    roleAllowedCategories: createRoleAllowedCategoriesService(db),
    roleAllowedScopeTypes: createRoleAllowedScopeTypesService(db),
    roleDelegations: createRoleDelegationsService(db),
    authorizationResources: createAuthorizationResourcesService(db),
    authorizationScopes: createAuthorizationScopesService(db),
    userRoleAssignments: createUserRoleAssignmentsService(db),
    userInvitations: createUserInvitationsService(db),
    invitationCategories: createInvitationCategoriesService(db),
    invitationDepartments: createInvitationDepartmentsService(db),
    invitationRoles: createInvitationRolesService(db),
    authorizationAuditLogs: createAuthorizationAuditLogsService(db),
    studentProfiles: createStudentProfilesService(db),
    studentAcademicRecords: createStudentAcademicRecordsService(db),
    skills: createSkillsService(db),
    studentSkills: createStudentSkillsService(db),
    assessments: createAssessmentsService(db),
    assessmentSkills: createAssessmentSkillsService(db),
    studentAssessments: createStudentAssessmentsService(db),
    studentAssessmentResults: createStudentAssessmentResultsService(db),
    studentProjects: createStudentProjectsService(db),
    studentProjectSkills: createStudentProjectSkillsService(db),
    studentExperiences: createStudentExperiencesService(db),
    studentCertifications: createStudentCertificationsService(db),
    studentAchievements: createStudentAchievementsService(db),
    studentCareerPreferences: createStudentCareerPreferencesService(db),
    studentIntegrations: createStudentIntegrationsService(db),
    studentReadinessScores: createStudentReadinessScoresService(db),
    studentEvidence: createStudentEvidenceService(db),
    verificationRecords: createVerificationRecordsService(db),
    studentSkillEvidence: createStudentSkillEvidenceService(db),
    studentAiContext: createStudentAiContextService(db),
    jobDescriptions: createJobDescriptionsService(db),
    resumeTemplates: createResumeTemplatesService(db),
    resumes: createResumesService(db),
    resumeVersions: createResumeVersionsService(db),
    resumeSections: createResumeSectionsService(db),
    resumeItems: createResumeItemsService(db),
    resumeItemEvidence: createResumeItemEvidenceService(db),
    aiConversations: createAiConversationsService(db),
    aiMessages: createAiMessagesService(db),
    aiMemories: createAiMemoriesService(db),
    aiContextSnapshots: createAiContextSnapshotsService(db),
    aiAgentRuns: createAiAgentRunsService(db),
    aiToolPermissions: createAiToolPermissionsService(db),
    aiToolCalls: createAiToolCallsService(db),
    aiEmbeddings: createAiEmbeddingsService(db),
    resumeTailoringSessions: createResumeTailoringSessionsService(db),
    resumeAtsEvaluations: createResumeAtsEvaluationsService(db),
    resumeAtsFindings: createResumeAtsFindingsService(db),
    resumeChangeRequests: createResumeChangeRequestsService(db),
    aiUsageLogs: createAiUsageLogsService(db),
    aiUsageLimits: createAiUsageLimitsService(db),
    aiUsageCounters: createAiUsageCountersService(db),
    aiUsageReservations: createAiUsageReservationsService(db),
    aiFeedback: createAiFeedbackService(db),
    aiSafetyEvents: createAiSafetyEventsService(db),
    aiDataAccessLogs: createAiDataAccessLogsService(db),
    aiBackgroundJobs: createAiBackgroundJobsService(db),
    tenantOutbox: createTenantOutboxService(db),
  };
}

export type TenantServices = ReturnType<typeof createTenantServices>;
