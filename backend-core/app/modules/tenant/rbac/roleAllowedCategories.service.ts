import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, RoleAllowedCategoriesTable } from "../../../database/tenant";

const roleAllowedCategoriesFieldsSchema = z.object({
  role_id: z.string(),
  category_id: z.string(),
}).strict();
const keySchema = z.object({ role_id: z.string().min(1), category_id: z.string().min(1) }).strict();

export type CreateRoleAllowedCategoriesInput = z.input<typeof roleAllowedCategoriesFieldsSchema>;
export type RoleAllowedCategories = Selectable<RoleAllowedCategoriesTable>;

export class RoleAllowedCategoriesNotFoundError extends Error {
  constructor(key: string) {
    super(`role_allowed_categories record '${key}' was not found`);
    this.name = "RoleAllowedCategoriesNotFoundError";
  }
}

export function createRoleAllowedCategoriesService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateRoleAllowedCategoriesInput): Promise<RoleAllowedCategories> {
      const parsed = roleAllowedCategoriesFieldsSchema.parse(input);
      const values: Insertable<RoleAllowedCategoriesTable> = parsed;
      return db.insertInto("role_allowed_categories").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(role_id: string, category_id: string): Promise<RoleAllowedCategories> {
      const key = keySchema.parse({ role_id, category_id });
      const row = await db.selectFrom("role_allowed_categories").selectAll()
        .where("role_id", "=", role_id)
        .where("category_id", "=", category_id)
        .executeTakeFirst();
      if (!row) throw new RoleAllowedCategoriesNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<RoleAllowedCategories[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("role_allowed_categories").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(role_id: string, category_id: string): Promise<RoleAllowedCategories> {
      const key = keySchema.parse({ role_id, category_id });
      let query = db.deleteFrom("role_allowed_categories");
      query = query.where("role_id", "=", key.role_id);
      query = query.where("category_id", "=", key.category_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new RoleAllowedCategoriesNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
