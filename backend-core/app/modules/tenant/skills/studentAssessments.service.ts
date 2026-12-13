import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentAssessmentsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentAssessmentsFieldsSchema = z.object({
  student_id: z.string(),
  assessment_id: z.string(),
  attempt_number: z.number().int(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  submitted_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
}).strict();
const updateStudentAssessmentsSchema = z.object({
  student_id: z.string().optional(),
  assessment_id: z.string().optional(),
  attempt_number: z.number().int().optional(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  submitted_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student assessments field must be provided",
});

export type CreateStudentAssessmentsInput = z.input<typeof studentAssessmentsFieldsSchema>;
export type UpdateStudentAssessmentsInput = z.input<typeof updateStudentAssessmentsSchema>;
export type StudentAssessments = Selectable<StudentAssessmentsTable>;
export type ListStudentAssessmentsOptions = { limit?: number; offset?: number };

export class StudentAssessmentsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_assessments record '${id}' was not found`);
    this.name = "StudentAssessmentsNotFoundError";
  }
}

export function createStudentAssessmentsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_assessments", {
    createSchema: studentAssessmentsFieldsSchema,
    updateSchema: updateStudentAssessmentsSchema,
    createFields: ["student_id", "assessment_id", "attempt_number", "status", "started_at", "submitted_at", "completed_at"],
    updateFields: ["student_id", "assessment_id", "attempt_number", "status", "started_at", "submitted_at", "completed_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentAssessmentsNotFoundError(id),
  });
}
