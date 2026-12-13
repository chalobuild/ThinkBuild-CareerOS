import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, RolesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const rolesFieldsSchema = z.object({
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  is_system_role: z.boolean().optional(),
  is_editable: z.boolean().optional(),
  status: z.string().optional(),
  created_by_identity_id: z.string().nullable(),
}).strict();
const updateRolesSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  is_system_role: z.boolean().optional(),
  is_editable: z.boolean().optional(),
  status: z.string().optional(),
  created_by_identity_id: z.string().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one roles field must be provided",
});

export type CreateRolesInput = z.input<typeof rolesFieldsSchema>;
export type UpdateRolesInput = z.input<typeof updateRolesSchema>;
export type Roles = Selectable<RolesTable>;
export type ListRolesOptions = { limit?: number; offset?: number };

export class RolesNotFoundError extends Error {
  constructor(id: string) {
    super(`roles record '${id}' was not found`);
    this.name = "RolesNotFoundError";
  }
}

export function createRolesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "roles", {
    createSchema: rolesFieldsSchema,
    updateSchema: updateRolesSchema,
    createFields: ["name", "code", "description", "is_system_role", "is_editable", "status", "created_by_identity_id"],
    updateFields: ["name", "description", "is_system_role", "is_editable", "status", "created_by_identity_id"],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new RolesNotFoundError(id),
  });
}
