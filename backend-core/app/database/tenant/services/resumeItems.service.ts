import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeItemsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeItemsFieldsSchema = z.object({
  section_id: z.string(),
  student_id: z.string(),
  item_type: z.string(),
  position: z.number().int(),
  content: z.json().optional(),
}).strict();
const updateResumeItemsSchema = z.object({
  section_id: z.string().optional(),
  student_id: z.string().optional(),
  item_type: z.string().optional(),
  position: z.number().int().optional(),
  content: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume items field must be provided",
});

export type CreateResumeItemsInput = z.input<typeof resumeItemsFieldsSchema>;
export type UpdateResumeItemsInput = z.input<typeof updateResumeItemsSchema>;
export type ResumeItems = Selectable<ResumeItemsTable>;
export type ListResumeItemsOptions = { limit?: number; offset?: number };

export class ResumeItemsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_items record '${id}' was not found`);
    this.name = "ResumeItemsNotFoundError";
  }
}

export function createResumeItemsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_items", {
    createSchema: resumeItemsFieldsSchema,
    updateSchema: updateResumeItemsSchema,
    createFields: ["section_id", "student_id", "item_type", "position", "content"],
    updateFields: ["section_id", "student_id", "item_type", "position", "content"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeItemsNotFoundError(id),
  });
}
