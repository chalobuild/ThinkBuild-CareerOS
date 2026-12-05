import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiDataAccessLogsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiDataAccessLogsFieldsSchema = z.object({
  agent_run_id: z.string().nullable(),
  actor_user_id: z.string(),
  student_id: z.string().nullable(),
  source_type: z.string(),
  source_id: z.string().nullable(),
  permission_code: z.string(),
  decision: z.string(),
  correlation_id: z.string(),
}).strict();
const updateAiDataAccessLogsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiDataAccessLogs records cannot be updated" },
);

export type CreateAiDataAccessLogsInput = z.input<typeof aiDataAccessLogsFieldsSchema>;
export type UpdateAiDataAccessLogsInput = z.input<typeof updateAiDataAccessLogsSchema>;
export type AiDataAccessLogs = Selectable<AiDataAccessLogsTable>;
export type ListAiDataAccessLogsOptions = { limit?: number; offset?: number };

export class AiDataAccessLogsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_data_access_logs record '${id}' was not found`);
    this.name = "AiDataAccessLogsNotFoundError";
  }
}

export function createAiDataAccessLogsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_data_access_logs", {
    createSchema: aiDataAccessLogsFieldsSchema,
    updateSchema: updateAiDataAccessLogsSchema,
    createFields: ["agent_run_id", "actor_user_id", "student_id", "source_type", "source_id", "permission_code", "decision", "correlation_id"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiDataAccessLogsNotFoundError(id),
  });
}
