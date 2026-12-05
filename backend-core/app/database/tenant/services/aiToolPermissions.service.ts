import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiToolPermissionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiToolPermissionsFieldsSchema = z.object({
  tool_name: z.string(),
  permission_id: z.string(),
}).strict();
const updateAiToolPermissionsSchema = z.object({
  tool_name: z.string().optional(),
  permission_id: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai tool permissions field must be provided",
});

export type CreateAiToolPermissionsInput = z.input<typeof aiToolPermissionsFieldsSchema>;
export type UpdateAiToolPermissionsInput = z.input<typeof updateAiToolPermissionsSchema>;
export type AiToolPermissions = Selectable<AiToolPermissionsTable>;
export type ListAiToolPermissionsOptions = { limit?: number; offset?: number };

export class AiToolPermissionsNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_tool_permissions record '${id}' was not found`);
    this.name = "AiToolPermissionsNotFoundError";
  }
}

export function createAiToolPermissionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_tool_permissions", {
    createSchema: aiToolPermissionsFieldsSchema,
    updateSchema: updateAiToolPermissionsSchema,
    createFields: ["tool_name", "permission_id"],
    updateFields: ["tool_name", "permission_id"],
    deletePolicy: { kind: "hard" },
    immutable: false,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiToolPermissionsNotFoundError(id),
  });
}
