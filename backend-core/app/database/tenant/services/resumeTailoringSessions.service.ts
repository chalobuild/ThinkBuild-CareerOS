import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeTailoringSessionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeTailoringSessionsFieldsSchema = z.object({
  student_id: z.string(),
  resume_id: z.string(),
  base_version_id: z.string(),
  job_description_id: z.string(),
  conversation_id: z.string().nullable(),
  status: z.string().optional(),
}).strict();
const updateResumeTailoringSessionsSchema = z.object({
  student_id: z.string().optional(),
  resume_id: z.string().optional(),
  base_version_id: z.string().optional(),
  job_description_id: z.string().optional(),
  conversation_id: z.string().nullable().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume tailoring sessions field must be provided",
});

export type CreateResumeTailoringSessionsInput = z.input<typeof resumeTailoringSessionsFieldsSchema>;
export type UpdateResumeTailoringSessionsInput = z.input<typeof updateResumeTailoringSessionsSchema>;
export type ResumeTailoringSessions = Selectable<ResumeTailoringSessionsTable>;
export type ListResumeTailoringSessionsOptions = { limit?: number; offset?: number };

export class ResumeTailoringSessionsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_tailoring_sessions record '${id}' was not found`);
    this.name = "ResumeTailoringSessionsNotFoundError";
  }
}

export function createResumeTailoringSessionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_tailoring_sessions", {
    createSchema: resumeTailoringSessionsFieldsSchema,
    updateSchema: updateResumeTailoringSessionsSchema,
    createFields: ["student_id", "resume_id", "base_version_id", "job_description_id", "conversation_id", "status"],
    updateFields: ["student_id", "resume_id", "base_version_id", "job_description_id", "conversation_id", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeTailoringSessionsNotFoundError(id),
  });
}
