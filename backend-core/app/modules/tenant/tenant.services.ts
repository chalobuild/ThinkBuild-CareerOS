import type { Kysely } from "kysely";
import type { TenantDatabase } from "../../database/tenant";
import { createCollegeSettingsService } from "./college/collegeSettings.service";
import { createDepartmentsService } from "./college/departments.service";
import { createUsersService } from "./users/users.service";
import { createUserCategoriesService } from "./users/userCategories.service";
import { createUserCategoryAssignmentsService } from "./users/userCategoryAssignments.service";
import { createUserDepartmentMembershipsService } from "./users/userDepartmentMemberships.service";
import { createRolesService } from "./rbac/roles.service";
import { createPermissionsService } from "./rbac/permissions.service";
import { createRolePermissionsService } from "./rbac/rolePermissions.service";
import { createRoleAllowedCategoriesService } from "./rbac/roleAllowedCategories.service";
import { createRoleAllowedScopeTypesService } from "./rbac/roleAllowedScopeTypes.service";
import { createRoleDelegationsService } from "./rbac/roleDelegations.service";
import { createAuthorizationResourcesService } from "./rbac/authorizationResources.service";
import { createAuthorizationScopesService } from "./rbac/authorizationScopes.service";
import { createUserRoleAssignmentsService } from "./rbac/userRoleAssignments.service";
import { createUserInvitationsService } from "./users/userInvitations.service";
import { createInvitationCategoriesService } from "./users/invitationCategories.service";
import { createInvitationDepartmentsService } from "./users/invitationDepartments.service";
import { createInvitationRolesService } from "./users/invitationRoles.service";
import { createAuthorizationAuditLogsService } from "./rbac/authorizationAuditLogs.service";
import { createStudentProfilesService } from "./students/studentProfiles.service";
import { createStudentAcademicRecordsService } from "./students/studentAcademicRecords.service";
import { createSkillsService } from "./skills/skills.service";
import { createStudentSkillsService } from "./skills/studentSkills.service";
import { createAssessmentsService } from "./skills/assessments.service";
import { createAssessmentSkillsService } from "./skills/assessmentSkills.service";
import { createStudentAssessmentsService } from "./skills/studentAssessments.service";
import { createStudentAssessmentResultsService } from "./skills/studentAssessmentResults.service";
import { createStudentProjectsService } from "./students/studentProjects.service";
import { createStudentProjectSkillsService } from "./students/studentProjectSkills.service";
import { createStudentExperiencesService } from "./students/studentExperiences.service";
import { createStudentCertificationsService } from "./students/studentCertifications.service";
import { createStudentAchievementsService } from "./students/studentAchievements.service";
import { createStudentCareerPreferencesService } from "./students/studentCareerPreferences.service";
import { createStudentIntegrationsService } from "./students/studentIntegrations.service";
import { createStudentReadinessScoresService } from "./students/studentReadinessScores.service";
import { createStudentEvidenceService } from "./students/studentEvidence.service";
import { createVerificationRecordsService } from "./students/verificationRecords.service";
import { createStudentSkillEvidenceService } from "./skills/studentSkillEvidence.service";
import { createStudentAiContextService } from "./students/studentAiContext.service";
import { createJobDescriptionsService } from "./resumes/jobDescriptions.service";
import { createResumeTemplatesService } from "./resumes/resumeTemplates.service";
import { createResumesService } from "./resumes/resumes.service";
import { createResumeVersionsService } from "./resumes/resumeVersions.service";
import { createResumeSectionsService } from "./resumes/resumeSections.service";
import { createResumeItemsService } from "./resumes/resumeItems.service";
import { createResumeItemEvidenceService } from "./resumes/resumeItemEvidence.service";
import { createAiConversationsService } from "./ai/aiConversations.service";
import { createAiMessagesService } from "./ai/aiMessages.service";
import { createAiMemoriesService } from "./ai/aiMemories.service";
import { createAiContextSnapshotsService } from "./ai/aiContextSnapshots.service";
import { createAiAgentRunsService } from "./ai/aiAgentRuns.service";
import { createAiToolPermissionsService } from "./ai/aiToolPermissions.service";
import { createAiToolCallsService } from "./ai/aiToolCalls.service";
import { createAiEmbeddingsService } from "./ai/aiEmbeddings.service";
import { createResumeTailoringSessionsService } from "./resumes/resumeTailoringSessions.service";
import { createResumeAtsEvaluationsService } from "./resumes/resumeAtsEvaluations.service";
import { createResumeAtsFindingsService } from "./resumes/resumeAtsFindings.service";
import { createResumeChangeRequestsService } from "./resumes/resumeChangeRequests.service";
import { createAiUsageLogsService } from "./ai/aiUsageLogs.service";
import { createAiUsageLimitsService } from "./ai/aiUsageLimits.service";
import { createAiUsageCountersService } from "./ai/aiUsageCounters.service";
import { createAiUsageReservationsService } from "./ai/aiUsageReservations.service";
import { createAiFeedbackService } from "./ai/aiFeedback.service";
import { createAiSafetyEventsService } from "./ai/aiSafetyEvents.service";
import { createAiDataAccessLogsService } from "./ai/aiDataAccessLogs.service";
import { createAiBackgroundJobsService } from "./ai/aiBackgroundJobs.service";
import { createTenantOutboxService } from "./college/tenantOutbox.service";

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
