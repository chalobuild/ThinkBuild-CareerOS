import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentEvidenceTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentEvidenceFieldsSchema = z.object({
  student_id: z.string(),
  source_type: z.string(),
  source_id: z.string(),
  source_version: z.string().nullable(),
  summary: z.string().nullable(),
  status: z.string().optional(),
}).strict();
const updateStudentEvidenceSchema = z.object({
  student_id: z.string().optional(),
  source_type: z.string().optional(),
  source_id: z.string().optional(),
  source_version: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student evidence field must be provided",
});

export type CreateStudentEvidenceInput = z.input<typeof studentEvidenceFieldsSchema>;
export type UpdateStudentEvidenceInput = z.input<typeof updateStudentEvidenceSchema>;
export type StudentEvidence = Selectable<StudentEvidenceTable>;
export type ListStudentEvidenceOptions = { limit?: number; offset?: number };

export class StudentEvidenceNotFoundError extends Error {
  constructor(id: string) {
    super(`student_evidence record '${id}' was not found`);
    this.name = "StudentEvidenceNotFoundError";
  }
}

export function createStudentEvidenceService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_evidence", {
    createSchema: studentEvidenceFieldsSchema,
    updateSchema: updateStudentEvidenceSchema,
    createFields: ["student_id", "source_type", "source_id", "source_version", "summary", "status"],
    updateFields: ["student_id", "source_type", "source_id", "source_version", "summary", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentEvidenceNotFoundError(id),
  });
}
