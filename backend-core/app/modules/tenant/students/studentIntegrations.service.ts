import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentIntegrationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentIntegrationsFieldsSchema = z.object({
  student_id: z.string(),
  provider: z.string(),
  external_subject: z.string().nullable(),
  profile_url: z.string().nullable(),
  credential_secret_ref: z.string().nullable(),
  status: z.string().optional(),
  last_synced_at: z.coerce.date().nullable().optional(),
  metadata: z.json().optional(),
}).strict();
const updateStudentIntegrationsSchema = z.object({
  student_id: z.string().optional(),
  provider: z.string().optional(),
  external_subject: z.string().nullable().optional(),
  profile_url: z.string().nullable().optional(),
  credential_secret_ref: z.string().nullable().optional(),
  status: z.string().optional(),
  last_synced_at: z.coerce.date().nullable().optional(),
  metadata: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student integrations field must be provided",
});

export type CreateStudentIntegrationsInput = z.input<typeof studentIntegrationsFieldsSchema>;
export type UpdateStudentIntegrationsInput = z.input<typeof updateStudentIntegrationsSchema>;
export type StudentIntegrations = Selectable<StudentIntegrationsTable>;
export type ListStudentIntegrationsOptions = { limit?: number; offset?: number };

export class StudentIntegrationsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_integrations record '${id}' was not found`);
    this.name = "StudentIntegrationsNotFoundError";
  }
}

export function createStudentIntegrationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_integrations", {
    createSchema: studentIntegrationsFieldsSchema,
    updateSchema: updateStudentIntegrationsSchema,
    createFields: ["student_id", "provider", "external_subject", "profile_url", "credential_secret_ref", "status", "last_synced_at", "metadata"],
    updateFields: ["student_id", "provider", "external_subject", "profile_url", "credential_secret_ref", "status", "last_synced_at", "metadata"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentIntegrationsNotFoundError(id),
  });
}
