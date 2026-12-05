import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, VerificationRecordsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const verificationRecordsFieldsSchema = z.object({
  student_id: z.string(),
  evidence_id: z.string(),
  verified_by_user_id: z.string().nullable(),
  verification_type: z.string(),
  decision: z.string(),
  notes: z.string().nullable(),
  metadata: z.json().optional(),
  verified_at: z.coerce.date().optional(),
  expires_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict();
const updateVerificationRecordsSchema = z.object({}).strict().refine(
  () => false,
  { message: "VerificationRecords records cannot be updated" },
);

export type CreateVerificationRecordsInput = z.input<typeof verificationRecordsFieldsSchema>;
export type UpdateVerificationRecordsInput = z.input<typeof updateVerificationRecordsSchema>;
export type VerificationRecords = Selectable<VerificationRecordsTable>;
export type ListVerificationRecordsOptions = { limit?: number; offset?: number };

export class VerificationRecordsNotFoundError extends Error {
  constructor(id: string) {
    super(`verification_records record '${id}' was not found`);
    this.name = "VerificationRecordsNotFoundError";
  }
}

export function createVerificationRecordsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "verification_records", {
    createSchema: verificationRecordsFieldsSchema,
    updateSchema: updateVerificationRecordsSchema,
    createFields: ["student_id", "evidence_id", "verified_by_user_id", "verification_type", "decision", "notes", "metadata", "verified_at", "expires_at", "revoked_at"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new VerificationRecordsNotFoundError(id),
  });
}
