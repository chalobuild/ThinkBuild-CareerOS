import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiMessagesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiMessagesFieldsSchema = z.object({
  conversation_id: z.string(),
  sequence_number: z.union([z.string(), z.bigint()]),
  role: z.string(),
  content: z.json(),
  status: z.string().optional(),
  client_message_id: z.string().nullable(),
}).strict();
const updateAiMessagesSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiMessages records cannot be updated" },
);

export type CreateAiMessagesInput = z.input<typeof aiMessagesFieldsSchema>;
export type UpdateAiMessagesInput = z.input<typeof updateAiMessagesSchema>;
export type AiMessages = Selectable<AiMessagesTable>;
export type ListAiMessagesOptions = { limit?: number; offset?: number };

export class AiMessagesNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_messages record '${id}' was not found`);
    this.name = "AiMessagesNotFoundError";
  }
}

export function createAiMessagesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_messages", {
    createSchema: aiMessagesFieldsSchema,
    updateSchema: updateAiMessagesSchema,
    createFields: ["conversation_id", "sequence_number", "role", "content", "status", "client_message_id"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiMessagesNotFoundError(id),
  });
}
