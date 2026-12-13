import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiBackgroundJobsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiBackgroundJobsFieldsSchema = z.object({
  requested_by: z.string().nullable(),
  job_type: z.string(),
  status: z.string().optional(),
  priority: z.number().int().optional(),
  payload: z.json().optional(),
  result: z.json().nullable().optional(),
  idempotency_key: z.string(),
  attempts: z.number().int().optional(),
  max_attempts: z.number().int().optional(),
  error_message: z.string().nullable(),
  scheduled_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  lease_token: z.string().nullable(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
}).strict();
const updateAiBackgroundJobsSchema = z.object({
  requested_by: z.string().nullable().optional(),
  job_type: z.string().optional(),
  status: z.string().optional(),
  priority: z.number().int().optional(),
  payload: z.json().optional(),
  result: z.json().nullable().optional(),
  idempotency_key: z.string().optional(),
  attempts: z.number().int().optional(),
  max_attempts: z.number().int().optional(),
  error_message: z.string().nullable().optional(),
  scheduled_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  lease_token: z.string().nullable().optional(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai background jobs field must be provided",
});

export type CreateAiBackgroundJobsInput = z.input<typeof aiBackgroundJobsFieldsSchema>;
export type UpdateAiBackgroundJobsInput = z.input<typeof updateAiBackgroundJobsSchema>;
export type AiBackgroundJobs = Selectable<AiBackgroundJobsTable>;
export type ListAiBackgroundJobsOptions = { limit?: number; offset?: number };

export class AiBackgroundJobsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_background_jobs record '${id}' was not found`);
    this.name = "AiBackgroundJobsNotFoundError";
  }
}

export function createAiBackgroundJobsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_background_jobs", {
    createSchema: aiBackgroundJobsFieldsSchema,
    updateSchema: updateAiBackgroundJobsSchema,
    createFields: ["requested_by", "job_type", "status", "priority", "payload", "result", "idempotency_key", "attempts", "max_attempts", "error_message", "scheduled_at", "lease_expires_at", "lease_token", "started_at", "completed_at"],
    updateFields: ["requested_by", "job_type", "status", "priority", "payload", "result", "idempotency_key", "attempts", "max_attempts", "error_message", "scheduled_at", "lease_expires_at", "lease_token", "started_at", "completed_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiBackgroundJobsNotFoundError(id),
  });
}
