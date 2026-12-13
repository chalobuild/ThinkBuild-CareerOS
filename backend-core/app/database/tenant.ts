// Deploy this schema independently to every college database.
// users.identity_id references the platform identity logically.
// Student IDs refer to student_profiles; user IDs refer to users.
import type { Generated } from "kysely";
import type { GeneratedTimestamp, Timestamp, PgBigInt, PgNumeric, PgDate, JsonColumn, NullableJsonColumn, NullableTimestamp, NullablePgDate, NullablePgNumeric, NullablePgBigInt, VectorColumn, GeneratedJsonColumn, GeneratedPgBigInt, GeneratedPgNumeric } from "./common";

export interface CollegeSettingsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  college_id: string;
  timezone: Generated<string>;
  locale: Generated<string>;
  allow_student_registration: Generated<boolean>;
  require_staff_mfa: Generated<boolean>;
  allow_custom_roles: Generated<boolean>;
  authorization_version: GeneratedPgBigInt;
  authentication_policy: GeneratedJsonColumn;
  configuration: GeneratedJsonColumn;
}

export interface DepartmentsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  parent_department_id: string | null;
  name: string;
  code: string;
  department_type: string;
  description: string | null;
  status: Generated<string>;
  metadata: GeneratedJsonColumn;
  deleted_at: NullableTimestamp;
}

export interface UsersTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  identity_id: string;
  display_name: string;
  institutional_email: string | null;
  status: Generated<string>;
  authorization_version: GeneratedPgBigInt;
  invited_by_identity_id: string | null;
  joined_at: NullableTimestamp;
  last_active_at: NullableTimestamp;
  deleted_at: NullableTimestamp;
}

export interface UserCategoriesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  code: string;
  description: string | null;
  is_system_category: Generated<boolean>;
  status: Generated<string>;
}

export interface UserCategoryAssignmentsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  category_id: string;
  assigned_by_identity_id: string | null;
  status: Generated<string>;
  valid_from: GeneratedTimestamp;
  valid_until: NullableTimestamp;
}

export interface UserDepartmentMembershipsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  department_id: string;
  membership_type: string;
  is_primary: Generated<boolean>;
  status: Generated<string>;
  valid_from: GeneratedTimestamp;
  valid_until: NullableTimestamp;
  assigned_by_identity_id: string | null;
}

export interface RolesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  code: string;
  description: string | null;
  is_system_role: Generated<boolean>;
  is_editable: Generated<boolean>;
  status: Generated<string>;
  created_by_identity_id: string | null;
  deleted_at: NullableTimestamp;
}

export interface PermissionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  code: string;
  resource: string;
  action: string;
  description: string | null;
  is_sensitive: Generated<boolean>;
  is_delegable: Generated<boolean>;
  introduced_in_version: string;
  status: Generated<string>;
}

export interface RolePermissionsTable {
  role_id: string;
  permission_id: string;
  granted_by_identity_id: string | null;
  created_at: GeneratedTimestamp;
}

export interface RoleAllowedCategoriesTable {
  role_id: string;
  category_id: string;
  created_at: GeneratedTimestamp;
}

export interface RoleAllowedScopeTypesTable {
  role_id: string;
  scope_type: string;
  created_at: GeneratedTimestamp;
}

export interface RoleDelegationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  granting_role_id: string;
  grantable_role_id: string;
}

export interface AuthorizationResourcesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  parent_resource_id: string | null;
  resource_type: string;
  business_resource_id: string;
  status: Generated<string>;
}

export interface AuthorizationScopesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  parent_scope_id: string | null;
  scope_type: string;
  department_id: string | null;
  self_user_id: string | null;
  authorization_resource_id: string | null;
  status: Generated<string>;
}

export interface UserRoleAssignmentsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  role_id: string;
  scope_id: string;
  assigned_by_identity_id: string | null;
  include_descendant_scopes: Generated<boolean>;
  assignment_source: string;
  status: Generated<string>;
  valid_from: GeneratedTimestamp;
  valid_until: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface UserInvitationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  invited_email: string;
  created_by_identity_id: string | null;
  accepted_user_id: string | null;
  status: Generated<string>;
  expires_at: Timestamp;
  accepted_at: NullableTimestamp;
}

export interface InvitationCategoriesTable {
  invitation_id: string;
  category_id: string;
}

export interface InvitationDepartmentsTable {
  invitation_id: string;
  department_id: string;
  membership_type: string;
  is_primary: Generated<boolean>;
}

export interface InvitationRolesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  invitation_id: string;
  role_id: string;
  scope_id: string;
  include_descendant_scopes: Generated<boolean>;
  access_valid_until: NullableTimestamp;
}

export interface AuthorizationAuditLogsTable {
  id: Generated<string>;
  actor_identity_id: string | null;
  actor_user_id: string | null;
  target_user_id: string | null;
  role_id: string | null;
  scope_id: string | null;
  support_grant_id: string | null;
  event_type: string;
  event_status: string;
  resource_type: string | null;
  resource_id: string | null;
  permission_code: string | null;
  previous_state: NullableJsonColumn;
  new_state: NullableJsonColumn;
  correlation_id: string;
  created_at: GeneratedTimestamp;
}

export interface StudentProfilesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  enrollment_number: string;
  degree: string | null;
  graduation_year: number | null;
  headline: string | null;
  bio: string | null;
  profile_version: GeneratedPgBigInt;
  status: Generated<string>;
}

export interface StudentAcademicRecordsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  academic_period: string;
  institution_name: string | null;
  record_type: string;
  metric_name: string;
  metric_value: PgNumeric;
  max_value: NullablePgNumeric;
  verification_status: Generated<string>;
}

export interface SkillsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  normalized_name: string;
  category: string | null;
  description: string | null;
  status: Generated<string>;
}

export interface StudentSkillsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  skill_id: string;
  proficiency: string | null;
  verification_status: Generated<string>;
  last_assessed_at: NullableTimestamp;
}

export interface AssessmentsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  title: string;
  description: string | null;
  assessment_type: string;
  status: Generated<string>;
  version: Generated<number>;
  configuration: GeneratedJsonColumn;
}

export interface AssessmentSkillsTable {
  assessment_id: string;
  skill_id: string;
  weight: GeneratedPgNumeric;
}

export interface StudentAssessmentsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  assessment_id: string;
  attempt_number: number;
  status: Generated<string>;
  started_at: NullableTimestamp;
  submitted_at: NullableTimestamp;
  completed_at: NullableTimestamp;
}

export interface StudentAssessmentResultsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_assessment_id: string;
  student_id: string;
  skill_id: string | null;
  topic: string | null;
  score: PgNumeric;
  max_score: PgNumeric;
  feedback: string | null;
  details: GeneratedJsonColumn;
  verification_status: Generated<string>;
}

export interface StudentProjectsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  title: string;
  description: string;
  contribution: string | null;
  repository_url: string | null;
  demo_url: string | null;
  started_on: NullablePgDate;
  ended_on: NullablePgDate;
  verification_status: Generated<string>;
}

export interface StudentProjectSkillsTable {
  project_id: string;
  skill_id: string;
  created_at: GeneratedTimestamp;
}

export interface StudentExperiencesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  organization: string;
  title: string;
  employment_type: string | null;
  description: string | null;
  started_on: PgDate;
  ended_on: NullablePgDate;
  verification_status: Generated<string>;
}

export interface StudentCertificationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  name: string;
  issuer: string;
  credential_id: string | null;
  credential_url: string | null;
  issued_on: NullablePgDate;
  expires_on: NullablePgDate;
  verification_status: Generated<string>;
}

export interface StudentAchievementsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  title: string;
  description: string | null;
  awarded_on: NullablePgDate;
  verification_status: Generated<string>;
}

export interface StudentCareerPreferencesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  target_roles: GeneratedJsonColumn;
  target_companies: GeneratedJsonColumn;
  preferred_locations: GeneratedJsonColumn;
  preferences: GeneratedJsonColumn;
  memory_opt_in: Generated<boolean>;
}

export interface StudentIntegrationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  provider: string;
  external_subject: string | null;
  profile_url: string | null;
  credential_secret_ref: string | null;
  status: Generated<string>;
  last_synced_at: NullableTimestamp;
  metadata: GeneratedJsonColumn;
}

export interface StudentReadinessScoresTable {
  id: Generated<string>;
  student_id: string;
  score: PgNumeric;
  scoring_version: string;
  components: GeneratedJsonColumn;
  evaluated_at: GeneratedTimestamp;
}

export interface StudentEvidenceTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  source_type: string;
  source_id: string;
  source_version: string | null;
  summary: string | null;
  status: Generated<string>;
}

export interface VerificationRecordsTable {
  id: Generated<string>;
  student_id: string;
  evidence_id: string;
  verified_by_user_id: string | null;
  verification_type: string;
  decision: string;
  notes: string | null;
  metadata: GeneratedJsonColumn;
  verified_at: GeneratedTimestamp;
  expires_at: NullableTimestamp;
  revoked_at: NullableTimestamp;
}

export interface StudentSkillEvidenceTable {
  student_skill_id: string;
  evidence_id: string;
  student_id: string;
  created_at: GeneratedTimestamp;
}

export interface StudentAiContextTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  academic_summary: GeneratedJsonColumn;
  verified_skills: GeneratedJsonColumn;
  assessment_summary: GeneratedJsonColumn;
  project_summary: GeneratedJsonColumn;
  experience_summary: GeneratedJsonColumn;
  career_preferences: GeneratedJsonColumn;
  intelligence_summary: string | null;
  profile_version: PgBigInt;
  context_version: GeneratedPgBigInt;
  needs_refresh: Generated<boolean>;
  generated_at: NullableTimestamp;
}

export interface JobDescriptionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  created_by_user_id: string;
  title: string;
  company_name: string | null;
  source_type: string;
  source_resource_id: string | null;
  raw_text: string;
  parsed_requirements: GeneratedJsonColumn;
  content_hash: string;
  status: Generated<string>;
}

export interface ResumeTemplatesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  name: string;
  code: string;
  version: number;
  template_config: GeneratedJsonColumn;
  status: Generated<string>;
}

export interface ResumesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  title: string;
  status: Generated<string>;
}

export interface ResumeVersionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  resume_id: string;
  student_id: string;
  parent_version_id: string | null;
  template_id: string | null;
  version_number: number;
  status: Generated<string>;
  created_by_user_id: string;
  created_by_ai: Generated<boolean>;
  approved_by_user_id: string | null;
  approved_at: NullableTimestamp;
  content_hash: string | null;
}

export interface ResumeSectionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  resume_version_id: string;
  student_id: string;
  section_type: string;
  title: string;
  position: number;
  is_visible: Generated<boolean>;
}

export interface ResumeItemsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  section_id: string;
  student_id: string;
  item_type: string;
  position: number;
  content: GeneratedJsonColumn;
}

export interface ResumeItemEvidenceTable {
  resume_item_id: string;
  evidence_id: string;
  student_id: string;
  created_at: GeneratedTimestamp;
}

export interface AiConversationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  student_id: string | null;
  scope_id: string;
  feature: string;
  title: string | null;
  status: Generated<string>;
  summary: string | null;
  summary_through_sequence: NullablePgBigInt;
  deleted_at: NullableTimestamp;
}

export interface AiMessagesTable {
  id: Generated<string>;
  conversation_id: string;
  sequence_number: PgBigInt;
  role: string;
  content: JsonColumn;
  status: Generated<string>;
  client_message_id: string | null;
  created_at: GeneratedTimestamp;
}

export interface AiMemoriesTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  student_id: string | null;
  source_message_id: string | null;
  memory_type: string;
  content: JsonColumn;
  confidence: NullablePgNumeric;
  status: Generated<string>;
  expires_at: NullableTimestamp;
  deleted_at: NullableTimestamp;
}

export interface AiContextSnapshotsTable {
  id: Generated<string>;
  conversation_id: string;
  student_id: string | null;
  profile_version: NullablePgBigInt;
  context_version: NullablePgBigInt;
  source_references: GeneratedJsonColumn;
  policy_version: string;
  prompt_version: string;
  token_count: number | null;
  created_at: GeneratedTimestamp;
}

export interface AiAgentRunsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  conversation_id: string;
  requested_by_user_id: string;
  context_snapshot_id: string | null;
  input_message_id: string | null;
  request_id: string;
  idempotency_key: string;
  feature: string;
  agent_name: string;
  agent_version: string;
  status: Generated<string>;
  started_at: NullableTimestamp;
  completed_at: NullableTimestamp;
  error_code: string | null;
}

export interface AiToolPermissionsTable {
  id: Generated<string>;
  tool_name: string;
  permission_id: string;
  created_at: GeneratedTimestamp;
}

export interface AiToolCallsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  agent_run_id: string;
  tool_name: string;
  idempotency_key: string;
  arguments_redacted: GeneratedJsonColumn;
  result_reference: NullableJsonColumn;
  status: Generated<string>;
  started_at: NullableTimestamp;
  completed_at: NullableTimestamp;
  error_code: string | null;
}

export interface AiEmbeddingsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string | null;
  owner_user_id: string | null;
  scope_id: string;
  source_type: string;
  source_id: string;
  source_version: string;
  chunk_number: number;
  chunk_text: string | null;
  content_hash: string;
  embedding_model: string;
  embedding: VectorColumn;
  status: Generated<string>;
}

export interface ResumeTailoringSessionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  resume_id: string;
  base_version_id: string;
  job_description_id: string;
  conversation_id: string | null;
  status: Generated<string>;
}

export interface ResumeAtsEvaluationsTable {
  id: Generated<string>;
  student_id: string;
  resume_version_id: string;
  job_description_id: string | null;
  scoring_version: string;
  overall_score: PgNumeric;
  components: GeneratedJsonColumn;
  evaluated_at: GeneratedTimestamp;
}

export interface ResumeAtsFindingsTable {
  id: Generated<string>;
  evaluation_id: string;
  finding_type: string;
  severity: string;
  description: string;
  suggestion: string | null;
  metadata: GeneratedJsonColumn;
  created_at: GeneratedTimestamp;
}

export interface ResumeChangeRequestsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_id: string;
  resume_id: string;
  base_version_id: string;
  agent_run_id: string | null;
  proposed_changes: JsonColumn;
  evidence_references: GeneratedJsonColumn;
  status: Generated<string>;
  approved_by_user_id: string | null;
  applied_version_id: string | null;
  decided_at: NullableTimestamp;
}

export interface AiUsageLogsTable {
  id: Generated<string>;
  agent_run_id: string | null;
  request_id: string;
  provider_call_id: string;
  user_id: string;
  department_id: string | null;
  conversation_id: string | null;
  feature: string;
  provider: string;
  model: string;
  input_tokens: Generated<number>;
  output_tokens: Generated<number>;
  reasoning_tokens: Generated<number>;
  cached_input_tokens: Generated<number>;
  estimated_cost_usd: GeneratedPgNumeric;
  pricing_version: string;
  latency_ms: number | null;
  status: string;
  created_at: GeneratedTimestamp;
}

export interface AiUsageLimitsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  scope_type: string;
  scope_key: string;
  feature: string;
  period_type: string;
  max_tokens: NullablePgBigInt;
  max_requests: NullablePgBigInt;
  max_cost_usd: NullablePgNumeric;
  is_hard_limit: Generated<boolean>;
  status: Generated<string>;
}

export interface AiUsageCountersTable {
  id: Generated<string>;
  limit_id: string;
  consumed_tokens: GeneratedPgBigInt;
  consumed_requests: GeneratedPgBigInt;
  consumed_cost_usd: GeneratedPgNumeric;
  reserved_tokens: GeneratedPgBigInt;
  reserved_requests: GeneratedPgBigInt;
  reserved_cost_usd: GeneratedPgNumeric;
  period_start: Timestamp;
  period_end: Timestamp;
  updated_at: GeneratedTimestamp;
}

export interface AiUsageReservationsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  counter_id: string;
  request_id: string;
  reserved_tokens: PgBigInt;
  reserved_requests: PgBigInt;
  reserved_cost_usd: PgNumeric;
  status: Generated<string>;
  expires_at: Timestamp;
  reconciled_at: NullableTimestamp;
}

export interface AiFeedbackTable {
  id: Generated<string>;
  user_id: string;
  message_id: string;
  rating: number;
  comment: string | null;
  created_at: GeneratedTimestamp;
}

export interface AiSafetyEventsTable {
  id: Generated<string>;
  agent_run_id: string | null;
  conversation_id: string | null;
  event_type: string;
  severity: string;
  status: string;
  metadata: GeneratedJsonColumn;
  created_at: GeneratedTimestamp;
}

export interface AiDataAccessLogsTable {
  id: Generated<string>;
  agent_run_id: string | null;
  actor_user_id: string;
  student_id: string | null;
  source_type: string;
  source_id: string | null;
  permission_code: string;
  decision: string;
  correlation_id: string;
  created_at: GeneratedTimestamp;
}

export interface AiBackgroundJobsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  requested_by: string | null;
  job_type: string;
  status: Generated<string>;
  priority: Generated<number>;
  payload: GeneratedJsonColumn;
  result: NullableJsonColumn;
  idempotency_key: string;
  attempts: Generated<number>;
  max_attempts: Generated<number>;
  error_message: string | null;
  scheduled_at: GeneratedTimestamp;
  lease_expires_at: NullableTimestamp;
  lease_token: string | null;
  started_at: NullableTimestamp;
  completed_at: NullableTimestamp;
}

// Alumni Profiles Tables

export interface AlumniProfileTable{
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  user_id: string;
  degree: string | null;
  graduation_year: number;
  current_company: string | null;
  current_role: string | null;
  open_to_requests: Generated<boolean>;
  monthly_request_limit: Generated<number>;
  typical_reply_days: Generated<number>;
  mentorship_topics: GeneratedJsonColumn;
  verification_status: Generated<string>;
  chat_access_status: Generated<string>;
  status: Generated<string>;
  deleted_at: NullableTimestamp;
}

export interface ConnectionRequestsTable{ 
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  student_user_id: string;
  alumni_user_id: string;
  help_topic: string;
  note: string;
  share_name_degree: Generated<boolean>;
  share_readiness_skills: Generated<boolean>;
  share_resume: Generated<boolean>;
  resume_version_id: string | null;
  status: Generated<string>;
  responded_at: NullableTimestamp;
}


export interface ConnectionThreadsTable{
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  request_id: string;
  student_user_id: string;
  alumni_user_id: string;
  status: Generated<string>;
  last_message_at: NullableTimestamp;
}

export interface ConnectionMessageTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  thread_id: string;
  sender_user_id: string;
  body: string;
  is_auto_flagged: Generated<boolean>;
}

export interface MentorshipSessionsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  thread_id: string;
  offered_by_user_id: string;
  scheduled_at: Timestamp;
  duration_minutes: Generated<number>;
  meeting_mode: Generated<string>;
  meeting_url: string | null;
  status: Generated<string>;
}

export interface ConnectionFlagsTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  thread_id: string;
  flagged_message_id: string;
  source: string;
  reason: string;
  severity: string;
  status: Generated<string>;
  resolution_action: string | null;
  resolution_note: string | null;
  resolved_by_identity_id: string | null;
  resolved_at: NullableTimestamp;
}


export interface TenantOutboxTable {
  id: Generated<string>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  event_type: string;
  aggregate_id: string;
  idempotency_key: string;
  payload: JsonColumn;
  status: Generated<string>;
  attempts: Generated<number>;
  available_at: GeneratedTimestamp;
  lease_expires_at: NullableTimestamp;
  processed_at: NullableTimestamp;
}

export interface TenantDatabase {
  college_settings: CollegeSettingsTable;
  departments: DepartmentsTable;
  users: UsersTable;
  user_categories: UserCategoriesTable;
  user_category_assignments: UserCategoryAssignmentsTable;
  user_department_memberships: UserDepartmentMembershipsTable;
  roles: RolesTable;
  permissions: PermissionsTable;
  role_permissions: RolePermissionsTable;
  role_allowed_categories: RoleAllowedCategoriesTable;
  role_allowed_scope_types: RoleAllowedScopeTypesTable;
  role_delegations: RoleDelegationsTable;
  authorization_resources: AuthorizationResourcesTable;
  authorization_scopes: AuthorizationScopesTable;
  user_role_assignments: UserRoleAssignmentsTable;
  user_invitations: UserInvitationsTable;
  invitation_categories: InvitationCategoriesTable;
  invitation_departments: InvitationDepartmentsTable;
  invitation_roles: InvitationRolesTable;
  authorization_audit_logs: AuthorizationAuditLogsTable;
  student_profiles: StudentProfilesTable;
  student_academic_records: StudentAcademicRecordsTable;
  skills: SkillsTable;
  student_skills: StudentSkillsTable;
  assessments: AssessmentsTable;
  assessment_skills: AssessmentSkillsTable;
  student_assessments: StudentAssessmentsTable;
  student_assessment_results: StudentAssessmentResultsTable;
  student_projects: StudentProjectsTable;
  student_project_skills: StudentProjectSkillsTable;
  student_experiences: StudentExperiencesTable;
  student_certifications: StudentCertificationsTable;
  student_achievements: StudentAchievementsTable;
  student_career_preferences: StudentCareerPreferencesTable;
  student_integrations: StudentIntegrationsTable;
  student_readiness_scores: StudentReadinessScoresTable;
  student_evidence: StudentEvidenceTable;
  verification_records: VerificationRecordsTable;
  student_skill_evidence: StudentSkillEvidenceTable;
  student_ai_context: StudentAiContextTable;
  job_descriptions: JobDescriptionsTable;
  resume_templates: ResumeTemplatesTable;
  resumes: ResumesTable;
  resume_versions: ResumeVersionsTable;
  resume_sections: ResumeSectionsTable;
  resume_items: ResumeItemsTable;
  resume_item_evidence: ResumeItemEvidenceTable;
  ai_conversations: AiConversationsTable;
  ai_messages: AiMessagesTable;
  ai_memories: AiMemoriesTable;
  ai_context_snapshots: AiContextSnapshotsTable;
  ai_agent_runs: AiAgentRunsTable;
  ai_tool_permissions: AiToolPermissionsTable;
  ai_tool_calls: AiToolCallsTable;
  ai_embeddings: AiEmbeddingsTable;
  resume_tailoring_sessions: ResumeTailoringSessionsTable;
  resume_ats_evaluations: ResumeAtsEvaluationsTable;
  resume_ats_findings: ResumeAtsFindingsTable;
  resume_change_requests: ResumeChangeRequestsTable;
  ai_usage_logs: AiUsageLogsTable;
  ai_usage_limits: AiUsageLimitsTable;
  ai_usage_counters: AiUsageCountersTable;
  ai_usage_reservations: AiUsageReservationsTable;
  ai_feedback: AiFeedbackTable;
  ai_safety_events: AiSafetyEventsTable;
  ai_data_access_logs: AiDataAccessLogsTable;
  ai_background_jobs: AiBackgroundJobsTable;
  tenant_outbox: TenantOutboxTable;

  // Alumni Profiles tables
  alumni_profiles: AlumniProfileTable;
  connection_requests: ConnectionRequestsTable;
  connection_threads: ConnectionThreadsTable;
  connection_messages: ConnectionMessageTable;
  mentorship_sessions: MentorshipSessionsTable;
  connection_flags: ConnectionFlagsTable;
}
