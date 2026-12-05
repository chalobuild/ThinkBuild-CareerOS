import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentSkillsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentSkillsFieldsSchema = z.object({
  student_id: z.string(),
  skill_id: z.string(),
  proficiency: z.string().nullable(),
  verification_status: z.string().optional(),
  last_assessed_at: z.coerce.date().nullable().optional(),
}).strict();
const updateStudentSkillsSchema = z.object({
  student_id: z.string().optional(),
  skill_id: z.string().optional(),
  proficiency: z.string().nullable().optional(),
  verification_status: z.string().optional(),
  last_assessed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student skills field must be provided",
});

export type CreateStudentSkillsInput = z.input<typeof studentSkillsFieldsSchema>;
export type UpdateStudentSkillsInput = z.input<typeof updateStudentSkillsSchema>;
export type StudentSkills = Selectable<StudentSkillsTable>;
export type ListStudentSkillsOptions = { limit?: number; offset?: number };

export class StudentSkillsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_skills record '${id}' was not found`);
    this.name = "StudentSkillsNotFoundError";
  }
}

export function createStudentSkillsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_skills", {
    createSchema: studentSkillsFieldsSchema,
    updateSchema: updateStudentSkillsSchema,
    createFields: ["student_id", "skill_id", "proficiency", "verification_status", "last_assessed_at"],
    updateFields: ["student_id", "skill_id", "proficiency", "verification_status", "last_assessed_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentSkillsNotFoundError(id),
  });
}
