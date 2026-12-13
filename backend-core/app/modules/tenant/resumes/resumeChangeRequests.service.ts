import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeChangeRequestsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeChangeRequestsFieldsSchema = z.object({
  student_id: z.string(),
  resume_id: z.string(),
  base_version_id: z.string(),
  agent_run_id: z.string().nullable(),
  proposed_changes: z.json(),
  evidence_references: z.json().optional(),
  status: z.string().optional(),
  approved_by_user_id: z.string().nullable(),
  applied_version_id: z.string().nullable(),
  decided_at: z.coerce.date().nullable().optional(),
}).strict();
const updateResumeChangeRequestsSchema = z.object({
  student_id: z.string().optional(),
  resume_id: z.string().optional(),
  base_version_id: z.string().optional(),
  agent_run_id: z.string().nullable().optional(),
  proposed_changes: z.json().optional(),
  evidence_references: z.json().optional(),
  status: z.string().optional(),
  approved_by_user_id: z.string().nullable().optional(),
  applied_version_id: z.string().nullable().optional(),
  decided_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume change requests field must be provided",
});

export type CreateResumeChangeRequestsInput = z.input<typeof resumeChangeRequestsFieldsSchema>;
export type UpdateResumeChangeRequestsInput = z.input<typeof updateResumeChangeRequestsSchema>;
export type ResumeChangeRequests = Selectable<ResumeChangeRequestsTable>;
export type ListResumeChangeRequestsOptions = { limit?: number; offset?: number };

export class ResumeChangeRequestsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_change_requests record '${id}' was not found`);
    this.name = "ResumeChangeRequestsNotFoundError";
  }
}

export function createResumeChangeRequestsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_change_requests", {
    createSchema: resumeChangeRequestsFieldsSchema,
    updateSchema: updateResumeChangeRequestsSchema,
    createFields: ["student_id", "resume_id", "base_version_id", "agent_run_id", "proposed_changes", "evidence_references", "status", "approved_by_user_id", "applied_version_id", "decided_at"],
    updateFields: ["student_id", "resume_id", "base_version_id", "agent_run_id", "proposed_changes", "evidence_references", "status", "approved_by_user_id", "applied_version_id", "decided_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeChangeRequestsNotFoundError(id),
  });
}
