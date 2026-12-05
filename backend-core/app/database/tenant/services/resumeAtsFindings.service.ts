import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeAtsFindingsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeAtsFindingsFieldsSchema = z.object({
  evaluation_id: z.string(),
  finding_type: z.string(),
  severity: z.string(),
  description: z.string(),
  suggestion: z.string().nullable(),
  metadata: z.json().optional(),
}).strict();
const updateResumeAtsFindingsSchema = z.object({
  evaluation_id: z.string().optional(),
  finding_type: z.string().optional(),
  severity: z.string().optional(),
  description: z.string().optional(),
  suggestion: z.string().nullable().optional(),
  metadata: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume ats findings field must be provided",
});

export type CreateResumeAtsFindingsInput = z.input<typeof resumeAtsFindingsFieldsSchema>;
export type UpdateResumeAtsFindingsInput = z.input<typeof updateResumeAtsFindingsSchema>;
export type ResumeAtsFindings = Selectable<ResumeAtsFindingsTable>;
export type ListResumeAtsFindingsOptions = { limit?: number; offset?: number };

export class ResumeAtsFindingsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_ats_findings record '${id}' was not found`);
    this.name = "ResumeAtsFindingsNotFoundError";
  }
}

export function createResumeAtsFindingsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_ats_findings", {
    createSchema: resumeAtsFindingsFieldsSchema,
    updateSchema: updateResumeAtsFindingsSchema,
    createFields: ["evaluation_id", "finding_type", "severity", "description", "suggestion", "metadata"],
    updateFields: ["evaluation_id", "finding_type", "severity", "description", "suggestion", "metadata"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: false,
    notFoundError: (id) => new ResumeAtsFindingsNotFoundError(id),
  });
}
