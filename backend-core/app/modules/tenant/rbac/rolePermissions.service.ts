import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, RolePermissionsTable } from "../../../database/tenant";

const rolePermissionsFieldsSchema = z.object({
  role_id: z.string(),
  permission_id: z.string(),
  granted_by_identity_id: z.string().nullable(),
}).strict();
const keySchema = z.object({ role_id: z.string().min(1), permission_id: z.string().min(1) }).strict();

export type CreateRolePermissionsInput = z.input<typeof rolePermissionsFieldsSchema>;
export type RolePermissions = Selectable<RolePermissionsTable>;

export class RolePermissionsNotFoundError extends Error {
  constructor(key: string) {
    super(`role_permissions record '${key}' was not found`);
    this.name = "RolePermissionsNotFoundError";
  }
}

export function createRolePermissionsService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateRolePermissionsInput): Promise<RolePermissions> {
      const parsed = rolePermissionsFieldsSchema.parse(input);
      const values: Insertable<RolePermissionsTable> = parsed;
      return db.insertInto("role_permissions").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(role_id: string, permission_id: string): Promise<RolePermissions> {
      const key = keySchema.parse({ role_id, permission_id });
      const row = await db.selectFrom("role_permissions").selectAll()
        .where("role_id", "=", role_id)
        .where("permission_id", "=", permission_id)
        .executeTakeFirst();
      if (!row) throw new RolePermissionsNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<RolePermissions[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("role_permissions").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(role_id: string, permission_id: string): Promise<RolePermissions> {
      const key = keySchema.parse({ role_id, permission_id });
      let query = db.deleteFrom("role_permissions");
      query = query.where("role_id", "=", key.role_id);
      query = query.where("permission_id", "=", key.permission_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new RolePermissionsNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
