import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, SkillsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const skillsFieldsSchema = z.object({
  name: z.string(),
  normalized_name: z.string(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  status: z.string().optional(),
}).strict();
const updateSkillsSchema = z.object({
  name: z.string().optional(),
  normalized_name: z.string().optional(),
  category: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one skills field must be provided",
});

export type CreateSkillsInput = z.input<typeof skillsFieldsSchema>;
export type UpdateSkillsInput = z.input<typeof updateSkillsSchema>;
export type Skills = Selectable<SkillsTable>;
export type ListSkillsOptions = { limit?: number; offset?: number };

export class SkillsNotFoundError extends Error {
  constructor(id: string) {
    super(`skills record '${id}' was not found`);
    this.name = "SkillsNotFoundError";
  }
}

export function createSkillsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "skills", {
    createSchema: skillsFieldsSchema,
    updateSchema: updateSkillsSchema,
    createFields: ["name", "normalized_name", "category", "description", "status"],
    updateFields: ["name", "normalized_name", "category", "description", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new SkillsNotFoundError(id),
  });
}
