import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, PermissionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const permissionsFieldsSchema = z.object({
  code: z.string(),
  resource: z.string(),
  action: z.string(),
  description: z.string().nullable(),
  is_sensitive: z.boolean().optional(),
  is_delegable: z.boolean().optional(),
  introduced_in_version: z.string(),
  status: z.string().optional(),
}).strict();
const updatePermissionsSchema = z.object({
  resource: z.string().optional(),
  action: z.string().optional(),
  description: z.string().nullable().optional(),
  is_sensitive: z.boolean().optional(),
  is_delegable: z.boolean().optional(),
  introduced_in_version: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one permissions field must be provided",
});

export type CreatePermissionsInput = z.input<typeof permissionsFieldsSchema>;
export type UpdatePermissionsInput = z.input<typeof updatePermissionsSchema>;
export type Permissions = Selectable<PermissionsTable>;
export type ListPermissionsOptions = { limit?: number; offset?: number };

export class PermissionsNotFoundError extends Error {
  constructor(id: string) {
    super(`permissions record '${id}' was not found`);
    this.name = "PermissionsNotFoundError";
  }
}

export function createPermissionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "permissions", {
    createSchema: permissionsFieldsSchema,
    updateSchema: updatePermissionsSchema,
    createFields: ["code", "resource", "action", "description", "is_sensitive", "is_delegable", "introduced_in_version", "status"],
    updateFields: ["resource", "action", "description", "is_sensitive", "is_delegable", "introduced_in_version", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new PermissionsNotFoundError(id),
  });
}
