import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiToolCallsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiToolCallsFieldsSchema = z.object({
  agent_run_id: z.string(),
  tool_name: z.string(),
  idempotency_key: z.string(),
  arguments_redacted: z.json().optional(),
  result_reference: z.json().nullable().optional(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
  error_code: z.string().nullable(),
}).strict();
const updateAiToolCallsSchema = z.object({
  agent_run_id: z.string().optional(),
  tool_name: z.string().optional(),
  idempotency_key: z.string().optional(),
  arguments_redacted: z.json().optional(),
  result_reference: z.json().nullable().optional(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
  error_code: z.string().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai tool calls field must be provided",
});

export type CreateAiToolCallsInput = z.input<typeof aiToolCallsFieldsSchema>;
export type UpdateAiToolCallsInput = z.input<typeof updateAiToolCallsSchema>;
export type AiToolCalls = Selectable<AiToolCallsTable>;
export type ListAiToolCallsOptions = { limit?: number; offset?: number };

export class AiToolCallsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_tool_calls record '${id}' was not found`);
    this.name = "AiToolCallsNotFoundError";
  }
}

export function createAiToolCallsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_tool_calls", {
    createSchema: aiToolCallsFieldsSchema,
    updateSchema: updateAiToolCallsSchema,
    createFields: ["agent_run_id", "tool_name", "idempotency_key", "arguments_redacted", "result_reference", "status", "started_at", "completed_at", "error_code"],
    updateFields: ["agent_run_id", "tool_name", "idempotency_key", "arguments_redacted", "result_reference", "status", "started_at", "completed_at", "error_code"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiToolCallsNotFoundError(id),
  });
}
