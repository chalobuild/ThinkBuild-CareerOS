import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, RoleDelegationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const roleDelegationsFieldsSchema = z.object({
  granting_role_id: z.string(),
  grantable_role_id: z.string(),
}).strict();
const updateRoleDelegationsSchema = z.object({
  granting_role_id: z.string().optional(),
  grantable_role_id: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one role delegations field must be provided",
});

export type CreateRoleDelegationsInput = z.input<typeof roleDelegationsFieldsSchema>;
export type UpdateRoleDelegationsInput = z.input<typeof updateRoleDelegationsSchema>;
export type RoleDelegations = Selectable<RoleDelegationsTable>;
export type ListRoleDelegationsOptions = { limit?: number; offset?: number };

export class RoleDelegationsNotFoundError extends Error {
  constructor(id: string) {
    super(`role_delegations record '${id}' was not found`);
    this.name = "RoleDelegationsNotFoundError";
  }
}

export function createRoleDelegationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "role_delegations", {
    createSchema: roleDelegationsFieldsSchema,
    updateSchema: updateRoleDelegationsSchema,
    createFields: ["granting_role_id", "grantable_role_id"],
    updateFields: ["granting_role_id", "grantable_role_id"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new RoleDelegationsNotFoundError(id),
  });
}
