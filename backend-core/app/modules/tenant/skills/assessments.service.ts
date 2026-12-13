import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AssessmentsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const assessmentsFieldsSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  assessment_type: z.string(),
  status: z.string().optional(),
  version: z.number().int().optional(),
  configuration: z.json().optional(),
}).strict();
const updateAssessmentsSchema = z.object({
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  assessment_type: z.string().optional(),
  status: z.string().optional(),
  version: z.number().int().optional(),
  configuration: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one assessments field must be provided",
});

export type CreateAssessmentsInput = z.input<typeof assessmentsFieldsSchema>;
export type UpdateAssessmentsInput = z.input<typeof updateAssessmentsSchema>;
export type Assessments = Selectable<AssessmentsTable>;
export type ListAssessmentsOptions = { limit?: number; offset?: number };

export class AssessmentsNotFoundError extends Error {
  constructor(id: string) {
    super(`assessments record '${id}' was not found`);
    this.name = "AssessmentsNotFoundError";
  }
}

export function createAssessmentsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "assessments", {
    createSchema: assessmentsFieldsSchema,
    updateSchema: updateAssessmentsSchema,
    createFields: ["title", "description", "assessment_type", "status", "version", "configuration"],
    updateFields: ["title", "description", "assessment_type", "status", "version", "configuration"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AssessmentsNotFoundError(id),
  });
}
