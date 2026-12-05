import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiUsageLimitsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiUsageLimitsFieldsSchema = z.object({
  scope_type: z.string(),
  scope_key: z.string(),
  feature: z.string(),
  period_type: z.string(),
  max_tokens: z.union([z.string(), z.bigint()]).nullable().optional(),
  max_requests: z.union([z.string(), z.bigint()]).nullable().optional(),
  max_cost_usd: z.union([z.string(), z.number()]).nullable().optional(),
  is_hard_limit: z.boolean().optional(),
  status: z.string().optional(),
}).strict();
const updateAiUsageLimitsSchema = z.object({
  scope_type: z.string().optional(),
  scope_key: z.string().optional(),
  feature: z.string().optional(),
  period_type: z.string().optional(),
  max_tokens: z.union([z.string(), z.bigint()]).nullable().optional(),
  max_requests: z.union([z.string(), z.bigint()]).nullable().optional(),
  max_cost_usd: z.union([z.string(), z.number()]).nullable().optional(),
  is_hard_limit: z.boolean().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai usage limits field must be provided",
});

export type CreateAiUsageLimitsInput = z.input<typeof aiUsageLimitsFieldsSchema>;
export type UpdateAiUsageLimitsInput = z.input<typeof updateAiUsageLimitsSchema>;
export type AiUsageLimits = Selectable<AiUsageLimitsTable>;
export type ListAiUsageLimitsOptions = { limit?: number; offset?: number };

export class AiUsageLimitsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_usage_limits record '${id}' was not found`);
    this.name = "AiUsageLimitsNotFoundError";
  }
}

export function createAiUsageLimitsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_usage_limits", {
    createSchema: aiUsageLimitsFieldsSchema,
    updateSchema: updateAiUsageLimitsSchema,
    createFields: ["scope_type", "scope_key", "feature", "period_type", "max_tokens", "max_requests", "max_cost_usd", "is_hard_limit", "status"],
    updateFields: ["scope_type", "scope_key", "feature", "period_type", "max_tokens", "max_requests", "max_cost_usd", "is_hard_limit", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiUsageLimitsNotFoundError(id),
  });
}
