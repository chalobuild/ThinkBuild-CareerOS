import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumesFieldsSchema = z.object({
  student_id: z.string(),
  title: z.string(),
  status: z.string().optional(),
}).strict();
const updateResumesSchema = z.object({
  student_id: z.string().optional(),
  title: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resumes field must be provided",
});

export type CreateResumesInput = z.input<typeof resumesFieldsSchema>;
export type UpdateResumesInput = z.input<typeof updateResumesSchema>;
export type Resumes = Selectable<ResumesTable>;
export type ListResumesOptions = { limit?: number; offset?: number };

export class ResumesNotFoundError extends Error {
  constructor(id: string) {
    super(`resumes record '${id}' was not found`);
    this.name = "ResumesNotFoundError";
  }
}

export function createResumesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resumes", {
    createSchema: resumesFieldsSchema,
    updateSchema: updateResumesSchema,
    createFields: ["student_id", "title", "status"],
    updateFields: ["student_id", "title", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumesNotFoundError(id),
  });
}
