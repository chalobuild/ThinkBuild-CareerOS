import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiConversationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiConversationsFieldsSchema = z.object({
  user_id: z.string(),
  student_id: z.string().nullable(),
  scope_id: z.string(),
  feature: z.string(),
  title: z.string().nullable(),
  status: z.string().optional(),
  summary: z.string().nullable(),
  summary_through_sequence: z.union([z.string(), z.bigint()]).nullable().optional(),
}).strict();
const updateAiConversationsSchema = z.object({
  user_id: z.string().optional(),
  student_id: z.string().nullable().optional(),
  scope_id: z.string().optional(),
  feature: z.string().optional(),
  title: z.string().nullable().optional(),
  status: z.string().optional(),
  summary: z.string().nullable().optional(),
  summary_through_sequence: z.union([z.string(), z.bigint()]).nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai conversations field must be provided",
});

export type CreateAiConversationsInput = z.input<typeof aiConversationsFieldsSchema>;
export type UpdateAiConversationsInput = z.input<typeof updateAiConversationsSchema>;
export type AiConversations = Selectable<AiConversationsTable>;
export type ListAiConversationsOptions = { limit?: number; offset?: number };

export class AiConversationsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_conversations record '${id}' was not found`);
    this.name = "AiConversationsNotFoundError";
  }
}

export function createAiConversationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_conversations", {
    createSchema: aiConversationsFieldsSchema,
    updateSchema: updateAiConversationsSchema,
    createFields: ["user_id", "student_id", "scope_id", "feature", "title", "status", "summary", "summary_through_sequence"],
    updateFields: ["user_id", "student_id", "scope_id", "feature", "title", "status", "summary", "summary_through_sequence"],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiConversationsNotFoundError(id),
  });
}
