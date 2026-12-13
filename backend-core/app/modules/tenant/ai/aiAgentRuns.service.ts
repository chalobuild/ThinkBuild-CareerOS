import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiAgentRunsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiAgentRunsFieldsSchema = z.object({
  conversation_id: z.string(),
  requested_by_user_id: z.string(),
  context_snapshot_id: z.string().nullable(),
  input_message_id: z.string().nullable(),
  request_id: z.string(),
  idempotency_key: z.string(),
  feature: z.string(),
  agent_name: z.string(),
  agent_version: z.string(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
  error_code: z.string().nullable(),
}).strict();
const updateAiAgentRunsSchema = z.object({
  conversation_id: z.string().optional(),
  requested_by_user_id: z.string().optional(),
  context_snapshot_id: z.string().nullable().optional(),
  input_message_id: z.string().nullable().optional(),
  request_id: z.string().optional(),
  idempotency_key: z.string().optional(),
  feature: z.string().optional(),
  agent_name: z.string().optional(),
  agent_version: z.string().optional(),
  status: z.string().optional(),
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
  error_code: z.string().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai agent runs field must be provided",
});

export type CreateAiAgentRunsInput = z.input<typeof aiAgentRunsFieldsSchema>;
export type UpdateAiAgentRunsInput = z.input<typeof updateAiAgentRunsSchema>;
export type AiAgentRuns = Selectable<AiAgentRunsTable>;
export type ListAiAgentRunsOptions = { limit?: number; offset?: number };

export class AiAgentRunsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_agent_runs record '${id}' was not found`);
    this.name = "AiAgentRunsNotFoundError";
  }
}

export function createAiAgentRunsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_agent_runs", {
    createSchema: aiAgentRunsFieldsSchema,
    updateSchema: updateAiAgentRunsSchema,
    createFields: ["conversation_id", "requested_by_user_id", "context_snapshot_id", "input_message_id", "request_id", "idempotency_key", "feature", "agent_name", "agent_version", "status", "started_at", "completed_at", "error_code"],
    updateFields: ["conversation_id", "requested_by_user_id", "context_snapshot_id", "input_message_id", "request_id", "idempotency_key", "feature", "agent_name", "agent_version", "status", "started_at", "completed_at", "error_code"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiAgentRunsNotFoundError(id),
  });
}
