import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiUsageReservationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiUsageReservationsFieldsSchema = z.object({
  counter_id: z.string(),
  request_id: z.string(),
  reserved_tokens: z.union([z.string(), z.bigint()]),
  reserved_requests: z.union([z.string(), z.bigint()]),
  reserved_cost_usd: z.union([z.string(), z.number()]),
  status: z.string().optional(),
  expires_at: z.coerce.date(),
  reconciled_at: z.coerce.date().nullable().optional(),
}).strict();
const updateAiUsageReservationsSchema = z.object({
  counter_id: z.string().optional(),
  request_id: z.string().optional(),
  reserved_tokens: z.union([z.string(), z.bigint()]).optional(),
  reserved_requests: z.union([z.string(), z.bigint()]).optional(),
  reserved_cost_usd: z.union([z.string(), z.number()]).optional(),
  status: z.string().optional(),
  expires_at: z.coerce.date().optional(),
  reconciled_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai usage reservations field must be provided",
});

export type CreateAiUsageReservationsInput = z.input<typeof aiUsageReservationsFieldsSchema>;
export type UpdateAiUsageReservationsInput = z.input<typeof updateAiUsageReservationsSchema>;
export type AiUsageReservations = Selectable<AiUsageReservationsTable>;
export type ListAiUsageReservationsOptions = { limit?: number; offset?: number };

export class AiUsageReservationsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_usage_reservations record '${id}' was not found`);
    this.name = "AiUsageReservationsNotFoundError";
  }
}

export function createAiUsageReservationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_usage_reservations", {
    createSchema: aiUsageReservationsFieldsSchema,
    updateSchema: updateAiUsageReservationsSchema,
    createFields: ["counter_id", "request_id", "reserved_tokens", "reserved_requests", "reserved_cost_usd", "status", "expires_at", "reconciled_at"],
    updateFields: ["counter_id", "request_id", "reserved_tokens", "reserved_requests", "reserved_cost_usd", "status", "expires_at", "reconciled_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiUsageReservationsNotFoundError(id),
  });
}
