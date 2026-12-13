import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeAtsEvaluationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeAtsEvaluationsFieldsSchema = z.object({
  student_id: z.string(),
  resume_version_id: z.string(),
  job_description_id: z.string().nullable(),
  scoring_version: z.string(),
  overall_score: z.union([z.string(), z.number()]),
  components: z.json().optional(),
  evaluated_at: z.coerce.date().optional(),
}).strict();
const updateResumeAtsEvaluationsSchema = z.object({
  student_id: z.string().optional(),
  resume_version_id: z.string().optional(),
  job_description_id: z.string().nullable().optional(),
  scoring_version: z.string().optional(),
  overall_score: z.union([z.string(), z.number()]).optional(),
  components: z.json().optional(),
  evaluated_at: z.coerce.date().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume ats evaluations field must be provided",
});

export type CreateResumeAtsEvaluationsInput = z.input<typeof resumeAtsEvaluationsFieldsSchema>;
export type UpdateResumeAtsEvaluationsInput = z.input<typeof updateResumeAtsEvaluationsSchema>;
export type ResumeAtsEvaluations = Selectable<ResumeAtsEvaluationsTable>;
export type ListResumeAtsEvaluationsOptions = { limit?: number; offset?: number };

export class ResumeAtsEvaluationsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_ats_evaluations record '${id}' was not found`);
    this.name = "ResumeAtsEvaluationsNotFoundError";
  }
}

export function createResumeAtsEvaluationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_ats_evaluations", {
    createSchema: resumeAtsEvaluationsFieldsSchema,
    updateSchema: updateResumeAtsEvaluationsSchema,
    createFields: ["student_id", "resume_version_id", "job_description_id", "scoring_version", "overall_score", "components", "evaluated_at"],
    updateFields: ["student_id", "resume_version_id", "job_description_id", "scoring_version", "overall_score", "components", "evaluated_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: false,
    notFoundError: (id) => new ResumeAtsEvaluationsNotFoundError(id),
  });
}
