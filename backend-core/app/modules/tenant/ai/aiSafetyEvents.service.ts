import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiSafetyEventsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiSafetyEventsFieldsSchema = z.object({
  agent_run_id: z.string().nullable(),
  conversation_id: z.string().nullable(),
  event_type: z.string(),
  severity: z.string(),
  status: z.string(),
  metadata: z.json().optional(),
}).strict();
const updateAiSafetyEventsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiSafetyEvents records cannot be updated" },
);

export type CreateAiSafetyEventsInput = z.input<typeof aiSafetyEventsFieldsSchema>;
export type UpdateAiSafetyEventsInput = z.input<typeof updateAiSafetyEventsSchema>;
export type AiSafetyEvents = Selectable<AiSafetyEventsTable>;
export type ListAiSafetyEventsOptions = { limit?: number; offset?: number };

export class AiSafetyEventsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_safety_events record '${id}' was not found`);
    this.name = "AiSafetyEventsNotFoundError";
  }
}

export function createAiSafetyEventsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_safety_events", {
    createSchema: aiSafetyEventsFieldsSchema,
    updateSchema: updateAiSafetyEventsSchema,
    createFields: ["agent_run_id", "conversation_id", "event_type", "severity", "status", "metadata"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiSafetyEventsNotFoundError(id),
  });
}
