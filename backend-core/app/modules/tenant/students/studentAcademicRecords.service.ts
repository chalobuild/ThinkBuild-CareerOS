import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentAcademicRecordsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentAcademicRecordsFieldsSchema = z.object({
  student_id: z.string(),
  academic_period: z.string(),
  institution_name: z.string().nullable(),
  record_type: z.string(),
  metric_name: z.string(),
  metric_value: z.union([z.string(), z.number()]),
  max_value: z.union([z.string(), z.number()]).nullable().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentAcademicRecordsSchema = z.object({
  student_id: z.string().optional(),
  academic_period: z.string().optional(),
  institution_name: z.string().nullable().optional(),
  record_type: z.string().optional(),
  metric_name: z.string().optional(),
  metric_value: z.union([z.string(), z.number()]).optional(),
  max_value: z.union([z.string(), z.number()]).nullable().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student academic records field must be provided",
});

export type CreateStudentAcademicRecordsInput = z.input<typeof studentAcademicRecordsFieldsSchema>;
export type UpdateStudentAcademicRecordsInput = z.input<typeof updateStudentAcademicRecordsSchema>;
export type StudentAcademicRecords = Selectable<StudentAcademicRecordsTable>;
export type ListStudentAcademicRecordsOptions = { limit?: number; offset?: number };

export class StudentAcademicRecordsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_academic_records record '${id}' was not found`);
    this.name = "StudentAcademicRecordsNotFoundError";
  }
}

export function createStudentAcademicRecordsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_academic_records", {
    createSchema: studentAcademicRecordsFieldsSchema,
    updateSchema: updateStudentAcademicRecordsSchema,
    createFields: ["student_id", "academic_period", "institution_name", "record_type", "metric_name", "metric_value", "max_value", "verification_status"],
    updateFields: ["student_id", "academic_period", "institution_name", "record_type", "metric_name", "metric_value", "max_value", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentAcademicRecordsNotFoundError(id),
  });
}
