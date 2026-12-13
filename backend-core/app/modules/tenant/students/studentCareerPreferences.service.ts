import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentCareerPreferencesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentCareerPreferencesFieldsSchema = z.object({
  student_id: z.string(),
  target_roles: z.json().optional(),
  target_companies: z.json().optional(),
  preferred_locations: z.json().optional(),
  preferences: z.json().optional(),
  memory_opt_in: z.boolean().optional(),
}).strict();
const updateStudentCareerPreferencesSchema = z.object({
  student_id: z.string().optional(),
  target_roles: z.json().optional(),
  target_companies: z.json().optional(),
  preferred_locations: z.json().optional(),
  preferences: z.json().optional(),
  memory_opt_in: z.boolean().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student career preferences field must be provided",
});

export type CreateStudentCareerPreferencesInput = z.input<typeof studentCareerPreferencesFieldsSchema>;
export type UpdateStudentCareerPreferencesInput = z.input<typeof updateStudentCareerPreferencesSchema>;
export type StudentCareerPreferences = Selectable<StudentCareerPreferencesTable>;
export type ListStudentCareerPreferencesOptions = { limit?: number; offset?: number };

export class StudentCareerPreferencesNotFoundError extends Error {
  constructor(id: string) {
    super(`student_career_preferences record '${id}' was not found`);
    this.name = "StudentCareerPreferencesNotFoundError";
  }
}

export function createStudentCareerPreferencesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_career_preferences", {
    createSchema: studentCareerPreferencesFieldsSchema,
    updateSchema: updateStudentCareerPreferencesSchema,
    createFields: ["student_id", "target_roles", "target_companies", "preferred_locations", "preferences", "memory_opt_in"],
    updateFields: ["student_id", "target_roles", "target_companies", "preferred_locations", "preferences", "memory_opt_in"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentCareerPreferencesNotFoundError(id),
  });
}
