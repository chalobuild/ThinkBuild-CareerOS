import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeTemplatesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeTemplatesFieldsSchema = z.object({
  name: z.string(),
  code: z.string(),
  version: z.number().int(),
  template_config: z.json().optional(),
  status: z.string().optional(),
}).strict();
const updateResumeTemplatesSchema = z.object({
  name: z.string().optional(),
  version: z.number().int().optional(),
  template_config: z.json().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume templates field must be provided",
});

export type CreateResumeTemplatesInput = z.input<typeof resumeTemplatesFieldsSchema>;
export type UpdateResumeTemplatesInput = z.input<typeof updateResumeTemplatesSchema>;
export type ResumeTemplates = Selectable<ResumeTemplatesTable>;
export type ListResumeTemplatesOptions = { limit?: number; offset?: number };

export class ResumeTemplatesNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_templates record '${id}' was not found`);
    this.name = "ResumeTemplatesNotFoundError";
  }
}

export function createResumeTemplatesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_templates", {
    createSchema: resumeTemplatesFieldsSchema,
    updateSchema: updateResumeTemplatesSchema,
    createFields: ["name", "code", "version", "template_config", "status"],
    updateFields: ["name", "version", "template_config", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeTemplatesNotFoundError(id),
  });
}
