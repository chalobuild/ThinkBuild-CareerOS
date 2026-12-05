import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UsersTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const usersFieldsSchema = z.object({
  identity_id: z.string(),
  display_name: z.string(),
  institutional_email: z.string().nullable(),
  status: z.string().optional(),
  authorization_version: z.union([z.string(), z.bigint()]).optional(),
  invited_by_identity_id: z.string().nullable(),
  joined_at: z.coerce.date().nullable().optional(),
  last_active_at: z.coerce.date().nullable().optional(),
}).strict();
const updateUsersSchema = z.object({
  identity_id: z.string().optional(),
  display_name: z.string().optional(),
  institutional_email: z.string().nullable().optional(),
  status: z.string().optional(),
  authorization_version: z.union([z.string(), z.bigint()]).optional(),
  invited_by_identity_id: z.string().nullable().optional(),
  joined_at: z.coerce.date().nullable().optional(),
  last_active_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one users field must be provided",
});

export type CreateUsersInput = z.input<typeof usersFieldsSchema>;
export type UpdateUsersInput = z.input<typeof updateUsersSchema>;
export type Users = Selectable<UsersTable>;
export type ListUsersOptions = { limit?: number; offset?: number };

export class UsersNotFoundError extends Error {
  constructor(id: string) {
    super(`users record '${id}' was not found`);
    this.name = "UsersNotFoundError";
  }
}

export function createUsersService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "users", {
    createSchema: usersFieldsSchema,
    updateSchema: updateUsersSchema,
    createFields: ["identity_id", "display_name", "institutional_email", "status", "authorization_version", "invited_by_identity_id", "joined_at", "last_active_at"],
    updateFields: ["identity_id", "display_name", "institutional_email", "status", "authorization_version", "invited_by_identity_id", "joined_at", "last_active_at"],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UsersNotFoundError(id),
  });
}
