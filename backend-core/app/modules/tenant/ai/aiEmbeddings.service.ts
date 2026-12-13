import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiEmbeddingsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiEmbeddingsFieldsSchema = z.object({
  student_id: z.string().nullable(),
  owner_user_id: z.string().nullable(),
  scope_id: z.string(),
  source_type: z.string(),
  source_id: z.string(),
  source_version: z.string(),
  chunk_number: z.number().int(),
  chunk_text: z.string().nullable(),
  content_hash: z.string(),
  embedding_model: z.string(),
  embedding: z.string(),
  status: z.string().optional(),
}).strict();
const updateAiEmbeddingsSchema = z.object({
  student_id: z.string().nullable().optional(),
  owner_user_id: z.string().nullable().optional(),
  scope_id: z.string().optional(),
  source_type: z.string().optional(),
  source_id: z.string().optional(),
  source_version: z.string().optional(),
  chunk_number: z.number().int().optional(),
  chunk_text: z.string().nullable().optional(),
  content_hash: z.string().optional(),
  embedding_model: z.string().optional(),
  embedding: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai embeddings field must be provided",
});

export type CreateAiEmbeddingsInput = z.input<typeof aiEmbeddingsFieldsSchema>;
export type UpdateAiEmbeddingsInput = z.input<typeof updateAiEmbeddingsSchema>;
export type AiEmbeddings = Selectable<AiEmbeddingsTable>;
export type ListAiEmbeddingsOptions = { limit?: number; offset?: number };

export class AiEmbeddingsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_embeddings record '${id}' was not found`);
    this.name = "AiEmbeddingsNotFoundError";
  }
}

export function createAiEmbeddingsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_embeddings", {
    createSchema: aiEmbeddingsFieldsSchema,
    updateSchema: updateAiEmbeddingsSchema,
    createFields: ["student_id", "owner_user_id", "scope_id", "source_type", "source_id", "source_version", "chunk_number", "chunk_text", "content_hash", "embedding_model", "embedding", "status"],
    updateFields: ["student_id", "owner_user_id", "scope_id", "source_type", "source_id", "source_version", "chunk_number", "chunk_text", "content_hash", "embedding_model", "embedding", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AiEmbeddingsNotFoundError(id),
  });
}
