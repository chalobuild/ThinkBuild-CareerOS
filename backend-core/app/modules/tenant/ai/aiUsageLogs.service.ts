import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiUsageLogsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiUsageLogsFieldsSchema = z.object({
  agent_run_id: z.string().nullable(),
  request_id: z.string(),
  provider_call_id: z.string(),
  user_id: z.string(),
  department_id: z.string().nullable(),
  conversation_id: z.string().nullable(),
  feature: z.string(),
  provider: z.string(),
  model: z.string(),
  input_tokens: z.number().int().optional(),
  output_tokens: z.number().int().optional(),
  reasoning_tokens: z.number().int().optional(),
  cached_input_tokens: z.number().int().optional(),
  estimated_cost_usd: z.union([z.string(), z.number()]).optional(),
  pricing_version: z.string(),
  latency_ms: z.number().int().nullable(),
  status: z.string(),
}).strict();
const updateAiUsageLogsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiUsageLogs records cannot be updated" },
);

export type CreateAiUsageLogsInput = z.input<typeof aiUsageLogsFieldsSchema>;
export type UpdateAiUsageLogsInput = z.input<typeof updateAiUsageLogsSchema>;
export type AiUsageLogs = Selectable<AiUsageLogsTable>;
export type ListAiUsageLogsOptions = { limit?: number; offset?: number };

export class AiUsageLogsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_usage_logs record '${id}' was not found`);
    this.name = "AiUsageLogsNotFoundError";
  }
}

export function createAiUsageLogsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_usage_logs", {
    createSchema: aiUsageLogsFieldsSchema,
    updateSchema: updateAiUsageLogsSchema,
    createFields: ["agent_run_id", "request_id", "provider_call_id", "user_id", "department_id", "conversation_id", "feature", "provider", "model", "input_tokens", "output_tokens", "reasoning_tokens", "cached_input_tokens", "estimated_cost_usd", "pricing_version", "latency_ms", "status"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiUsageLogsNotFoundError(id),
  });
}
