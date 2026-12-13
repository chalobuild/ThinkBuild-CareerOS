import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentExperiencesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentExperiencesFieldsSchema = z.object({
  student_id: z.string(),
  organization: z.string(),
  title: z.string(),
  employment_type: z.string().nullable(),
  description: z.string().nullable(),
  started_on: z.iso.date(),
  ended_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentExperiencesSchema = z.object({
  student_id: z.string().optional(),
  organization: z.string().optional(),
  title: z.string().optional(),
  employment_type: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  started_on: z.iso.date().optional(),
  ended_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student experiences field must be provided",
});

export type CreateStudentExperiencesInput = z.input<typeof studentExperiencesFieldsSchema>;
export type UpdateStudentExperiencesInput = z.input<typeof updateStudentExperiencesSchema>;
export type StudentExperiences = Selectable<StudentExperiencesTable>;
export type ListStudentExperiencesOptions = { limit?: number; offset?: number };

export class StudentExperiencesNotFoundError extends Error {
  constructor(id: string) {
    super(`student_experiences record '${id}' was not found`);
    this.name = "StudentExperiencesNotFoundError";
  }
}

export function createStudentExperiencesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_experiences", {
    createSchema: studentExperiencesFieldsSchema,
    updateSchema: updateStudentExperiencesSchema,
    createFields: ["student_id", "organization", "title", "employment_type", "description", "started_on", "ended_on", "verification_status"],
    updateFields: ["student_id", "organization", "title", "employment_type", "description", "started_on", "ended_on", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentExperiencesNotFoundError(id),
  });
}
