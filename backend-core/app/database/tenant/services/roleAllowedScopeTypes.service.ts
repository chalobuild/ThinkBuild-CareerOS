import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, RoleAllowedScopeTypesTable } from "../../../database/tenant";

const roleAllowedScopeTypesFieldsSchema = z.object({
  role_id: z.string(),
  scope_type: z.string(),
}).strict();
const keySchema = z.object({ role_id: z.string().min(1), scope_type: z.string().min(1) }).strict();

export type CreateRoleAllowedScopeTypesInput = z.input<typeof roleAllowedScopeTypesFieldsSchema>;
export type RoleAllowedScopeTypes = Selectable<RoleAllowedScopeTypesTable>;

export class RoleAllowedScopeTypesNotFoundError extends Error {
  constructor(key: string) {
    super(`role_allowed_scope_types record '${key}' was not found`);
    this.name = "RoleAllowedScopeTypesNotFoundError";
  }
}

export function createRoleAllowedScopeTypesService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateRoleAllowedScopeTypesInput): Promise<RoleAllowedScopeTypes> {
      const parsed = roleAllowedScopeTypesFieldsSchema.parse(input);
      const values: Insertable<RoleAllowedScopeTypesTable> = parsed;
      return db.insertInto("role_allowed_scope_types").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(role_id: string, scope_type: string): Promise<RoleAllowedScopeTypes> {
      const key = keySchema.parse({ role_id, scope_type });
      const row = await db.selectFrom("role_allowed_scope_types").selectAll()
        .where("role_id", "=", role_id)
        .where("scope_type", "=", scope_type)
        .executeTakeFirst();
      if (!row) throw new RoleAllowedScopeTypesNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<RoleAllowedScopeTypes[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("role_allowed_scope_types").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(role_id: string, scope_type: string): Promise<RoleAllowedScopeTypes> {
      const key = keySchema.parse({ role_id, scope_type });
      let query = db.deleteFrom("role_allowed_scope_types");
      query = query.where("role_id", "=", key.role_id);
      query = query.where("scope_type", "=", key.scope_type);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new RoleAllowedScopeTypesNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
