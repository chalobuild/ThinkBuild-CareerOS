import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentAssessmentResultsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentAssessmentResultsFieldsSchema = z.object({
  student_assessment_id: z.string(),
  student_id: z.string(),
  skill_id: z.string().nullable(),
  topic: z.string().nullable(),
  score: z.union([z.string(), z.number()]),
  max_score: z.union([z.string(), z.number()]),
  feedback: z.string().nullable(),
  details: z.json().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentAssessmentResultsSchema = z.object({
  student_assessment_id: z.string().optional(),
  student_id: z.string().optional(),
  skill_id: z.string().nullable().optional(),
  topic: z.string().nullable().optional(),
  score: z.union([z.string(), z.number()]).optional(),
  max_score: z.union([z.string(), z.number()]).optional(),
  feedback: z.string().nullable().optional(),
  details: z.json().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student assessment results field must be provided",
});

export type CreateStudentAssessmentResultsInput = z.input<typeof studentAssessmentResultsFieldsSchema>;
export type UpdateStudentAssessmentResultsInput = z.input<typeof updateStudentAssessmentResultsSchema>;
export type StudentAssessmentResults = Selectable<StudentAssessmentResultsTable>;
export type ListStudentAssessmentResultsOptions = { limit?: number; offset?: number };

export class StudentAssessmentResultsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_assessment_results record '${id}' was not found`);
    this.name = "StudentAssessmentResultsNotFoundError";
  }
}

export function createStudentAssessmentResultsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_assessment_results", {
    createSchema: studentAssessmentResultsFieldsSchema,
    updateSchema: updateStudentAssessmentResultsSchema,
    createFields: ["student_assessment_id", "student_id", "skill_id", "topic", "score", "max_score", "feedback", "details", "verification_status"],
    updateFields: ["student_assessment_id", "student_id", "skill_id", "topic", "score", "max_score", "feedback", "details", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentAssessmentResultsNotFoundError(id),
  });
}
