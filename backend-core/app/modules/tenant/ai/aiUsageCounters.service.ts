import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiUsageCountersTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiUsageCountersFieldsSchema = z.object({
  limit_id: z.string(),
  consumed_tokens: z.union([z.string(), z.bigint()]).optional(),
  consumed_requests: z.union([z.string(), z.bigint()]).optional(),
  consumed_cost_usd: z.union([z.string(), z.number()]).optional(),
  reserved_tokens: z.union([z.string(), z.bigint()]).optional(),
  reserved_requests: z.union([z.string(), z.bigint()]).optional(),
  reserved_cost_usd: z.union([z.string(), z.number()]).optional(),
  period_start: z.coerce.date(),
  period_end: z.coerce.date(),
}).strict();
const updateAiUsageCountersSchema = z.object({
  limit_id: z.string().optional(),
  consumed_tokens: z.union([z.string(), z.bigint()]).optional(),
  consumed_requests: z.union([z.string(), z.bigint()]).optional(),
  consumed_cost_usd: z.union([z.string(), z.number()]).optional(),
  reserved_tokens: z.union([z.string(), z.bigint()]).optional(),
  reserved_requests: z.union([z.string(), z.bigint()]).optional(),
  reserved_cost_usd: z.union([z.string(), z.number()]).optional(),
  period_start: z.coerce.date().optional(),
  period_end: z.coerce.date().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai usage counters field must be provided",
});

export type CreateAiUsageCountersInput = z.input<typeof aiUsageCountersFieldsSchema>;
export type UpdateAiUsageCountersInput = z.input<typeof updateAiUsageCountersSchema>;
export type AiUsageCounters = Selectable<AiUsageCountersTable>;
export type ListAiUsageCountersOptions = { limit?: number; offset?: number };

export class AiUsageCountersNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_usage_counters record '${id}' was not found`);
    this.name = "AiUsageCountersNotFoundError";
  }
}

export function createAiUsageCountersService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_usage_counters", {
    createSchema: aiUsageCountersFieldsSchema,
    updateSchema: updateAiUsageCountersSchema,
    createFields: ["limit_id", "consumed_tokens", "consumed_requests", "consumed_cost_usd", "reserved_tokens", "reserved_requests", "reserved_cost_usd", "period_start", "period_end"],
    updateFields: ["limit_id", "consumed_tokens", "consumed_requests", "consumed_cost_usd", "reserved_tokens", "reserved_requests", "reserved_cost_usd", "period_start", "period_end"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiUsageCountersNotFoundError(id),
  });
}
