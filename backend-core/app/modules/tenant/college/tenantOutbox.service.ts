import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, TenantOutboxTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const tenantOutboxFieldsSchema = z.object({
  event_type: z.string(),
  aggregate_id: z.string(),
  idempotency_key: z.string(),
  payload: z.json(),
  status: z.string().optional(),
  attempts: z.number().int().optional(),
  available_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  processed_at: z.coerce.date().nullable().optional(),
}).strict();
const updateTenantOutboxSchema = z.object({
  event_type: z.string().optional(),
  aggregate_id: z.string().optional(),
  idempotency_key: z.string().optional(),
  payload: z.json().optional(),
  status: z.string().optional(),
  attempts: z.number().int().optional(),
  available_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  processed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one tenant outbox field must be provided",
});

export type CreateTenantOutboxInput = z.input<typeof tenantOutboxFieldsSchema>;
export type UpdateTenantOutboxInput = z.input<typeof updateTenantOutboxSchema>;
export type TenantOutbox = Selectable<TenantOutboxTable>;
export type ListTenantOutboxOptions = { limit?: number; offset?: number };

export class TenantOutboxNotFoundError extends Error {
  constructor(id: string) {
    super(`tenant_outbox record '${id}' was not found`);
    this.name = "TenantOutboxNotFoundError";
  }
}

export function createTenantOutboxService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "tenant_outbox", {
    createSchema: tenantOutboxFieldsSchema,
    updateSchema: updateTenantOutboxSchema,
    createFields: ["event_type", "aggregate_id", "idempotency_key", "payload", "status", "attempts", "available_at", "lease_expires_at", "processed_at"],
    updateFields: ["event_type", "aggregate_id", "idempotency_key", "payload", "status", "attempts", "available_at", "lease_expires_at", "processed_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new TenantOutboxNotFoundError(id),
  });
}
