import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiMemoriesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiMemoriesFieldsSchema = z.object({
  user_id: z.string(),
  student_id: z.string().nullable(),
  source_message_id: z.string().nullable(),
  memory_type: z.string(),
  content: z.json(),
  confidence: z.union([z.string(), z.number()]).nullable().optional(),
  status: z.string().optional(),
  expires_at: z.coerce.date().nullable().optional(),
}).strict();
const updateAiMemoriesSchema = z.object({
  user_id: z.string().optional(),
  student_id: z.string().nullable().optional(),
  source_message_id: z.string().nullable().optional(),
  memory_type: z.string().optional(),
  content: z.json().optional(),
  confidence: z.union([z.string(), z.number()]).nullable().optional(),
  status: z.string().optional(),
  expires_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai memories field must be provided",
});

export type CreateAiMemoriesInput = z.input<typeof aiMemoriesFieldsSchema>;
export type UpdateAiMemoriesInput = z.input<typeof updateAiMemoriesSchema>;
export type AiMemories = Selectable<AiMemoriesTable>;
export type ListAiMemoriesOptions = { limit?: number; offset?: number };

export class AiMemoriesNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_memories record '${id}' was not found`);
    this.name = "AiMemoriesNotFoundError";
  }
}

export function createAiMemoriesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_memories", {
    createSchema: aiMemoriesFieldsSchema,
    updateSchema: updateAiMemoriesSchema,
    createFields: ["user_id", "student_id", "source_message_id", "memory_type", "content", "confidence", "status", "expires_at"],
    updateFields: ["user_id", "student_id", "source_message_id", "memory_type", "content", "confidence", "status", "expires_at"],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiMemoriesNotFoundError(id),
  });
}
