import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeSectionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const resumeSectionsFieldsSchema = z.object({
  resume_version_id: z.string(),
  student_id: z.string(),
  section_type: z.string(),
  title: z.string(),
  position: z.number().int(),
  is_visible: z.boolean().optional(),
}).strict();
const updateResumeSectionsSchema = z.object({
  resume_version_id: z.string().optional(),
  student_id: z.string().optional(),
  section_type: z.string().optional(),
  title: z.string().optional(),
  position: z.number().int().optional(),
  is_visible: z.boolean().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one resume sections field must be provided",
});

export type CreateResumeSectionsInput = z.input<typeof resumeSectionsFieldsSchema>;
export type UpdateResumeSectionsInput = z.input<typeof updateResumeSectionsSchema>;
export type ResumeSections = Selectable<ResumeSectionsTable>;
export type ListResumeSectionsOptions = { limit?: number; offset?: number };

export class ResumeSectionsNotFoundError extends Error {
  constructor(id: string) {
    super(`resume_sections record '${id}' was not found`);
    this.name = "ResumeSectionsNotFoundError";
  }
}

export function createResumeSectionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "resume_sections", {
    createSchema: resumeSectionsFieldsSchema,
    updateSchema: updateResumeSectionsSchema,
    createFields: ["resume_version_id", "student_id", "section_type", "title", "position", "is_visible"],
    updateFields: ["resume_version_id", "student_id", "section_type", "title", "position", "is_visible"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new ResumeSectionsNotFoundError(id),
  });
}
