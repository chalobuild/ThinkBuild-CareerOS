import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeVersionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeVersionsFieldsSchema = z.object({
  resume_id: z.string(),
  student_id: z.string(),
  parent_version_id: z.string().nullable(),
  template_id: z.string().nullable(),
  version_number: z.number().int(),
  status: z.string().optional(),
  created_by_user_id: z.string(),
  created_by_ai: z.boolean().optional(),
  approved_by_user_id: z.string().nullable(),
  approved_at: z.coerce.date().nullable().optional(),
  content_hash: z.string().nullable(),
}).strict();
const updateResumeVersionsSchema = z.object({
  resume_id: z.string().optional(),
  student_id: z.string().optional(),
  parent_version_id: z.string().nullable().optional(),
  template_id: z.string().nullable().optional(),
  version_number: z.number().int().optional(),
  status: z.string().optional(),
  created_by_user_id: z.string().optional(),
  created_by_ai: z.boolean().optional(),
  approved_by_user_id: z.string().nullable().optional(),
  approved_at: z.coerce.date().nullable().optional(),
  content_hash: z.string().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume versions field must be provided",
});

export type CreateResumeVersionsInput = z.input<typeof resumeVersionsFieldsSchema>;
export type UpdateResumeVersionsInput = z.input<typeof updateResumeVersionsSchema>;
export type ResumeVersions = Selectable<ResumeVersionsTable>;
export type ListResumeVersionsOptions = { limit?: number; offset?: number };

export class ResumeVersionsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_versions record '${id}' was not found`);
    this.name = "ResumeVersionsNotFoundError";
  }
}

export function createResumeVersionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_versions", {
    createSchema: resumeVersionsFieldsSchema,
    updateSchema: updateResumeVersionsSchema,
    createFields: ["resume_id", "student_id", "parent_version_id", "template_id", "version_number", "status", "created_by_user_id", "created_by_ai", "approved_by_user_id", "approved_at", "content_hash"],
    updateFields: ["resume_id", "student_id", "parent_version_id", "template_id", "version_number", "status", "created_by_user_id", "created_by_ai", "approved_by_user_id", "approved_at", "content_hash"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeVersionsNotFoundError(id),
  });
}
