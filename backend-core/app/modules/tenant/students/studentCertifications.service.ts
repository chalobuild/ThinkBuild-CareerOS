import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentCertificationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentCertificationsFieldsSchema = z.object({
  student_id: z.string(),
  name: z.string(),
  issuer: z.string(),
  credential_id: z.string().nullable(),
  credential_url: z.string().nullable(),
  issued_on: z.iso.date().nullable().optional(),
  expires_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentCertificationsSchema = z.object({
  student_id: z.string().optional(),
  name: z.string().optional(),
  issuer: z.string().optional(),
  credential_id: z.string().nullable().optional(),
  credential_url: z.string().nullable().optional(),
  issued_on: z.iso.date().nullable().optional(),
  expires_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student certifications field must be provided",
});

export type CreateStudentCertificationsInput = z.input<typeof studentCertificationsFieldsSchema>;
export type UpdateStudentCertificationsInput = z.input<typeof updateStudentCertificationsSchema>;
export type StudentCertifications = Selectable<StudentCertificationsTable>;
export type ListStudentCertificationsOptions = { limit?: number; offset?: number };

export class StudentCertificationsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_certifications record '${id}' was not found`);
    this.name = "StudentCertificationsNotFoundError";
  }
}

export function createStudentCertificationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_certifications", {
    createSchema: studentCertificationsFieldsSchema,
    updateSchema: updateStudentCertificationsSchema,
    createFields: ["student_id", "name", "issuer", "credential_id", "credential_url", "issued_on", "expires_on", "verification_status"],
    updateFields: ["student_id", "name", "issuer", "credential_id", "credential_url", "issued_on", "expires_on", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentCertificationsNotFoundError(id),
  });
}
