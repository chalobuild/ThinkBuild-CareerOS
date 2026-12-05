import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiContextSnapshotsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiContextSnapshotsFieldsSchema = z.object({
  conversation_id: z.string(),
  student_id: z.string().nullable(),
  profile_version: z.union([z.string(), z.bigint()]).nullable().optional(),
  context_version: z.union([z.string(), z.bigint()]).nullable().optional(),
  source_references: z.json().optional(),
  policy_version: z.string(),
  prompt_version: z.string(),
  token_count: z.number().int().nullable(),
}).strict();
const updateAiContextSnapshotsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiContextSnapshots records cannot be updated" },
);

export type CreateAiContextSnapshotsInput = z.input<typeof aiContextSnapshotsFieldsSchema>;
export type UpdateAiContextSnapshotsInput = z.input<typeof updateAiContextSnapshotsSchema>;
export type AiContextSnapshots = Selectable<AiContextSnapshotsTable>;
export type ListAiContextSnapshotsOptions = { limit?: number; offset?: number };

export class AiContextSnapshotsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_context_snapshots record '${id}' was not found`);
    this.name = "AiContextSnapshotsNotFoundError";
  }
}

export function createAiContextSnapshotsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_context_snapshots", {
    createSchema: aiContextSnapshotsFieldsSchema,
    updateSchema: updateAiContextSnapshotsSchema,
    createFields: ["conversation_id", "student_id", "profile_version", "context_version", "source_references", "policy_version", "prompt_version", "token_count"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiContextSnapshotsNotFoundError(id),
  });
}
