import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UserCategoriesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const userCategoriesFieldsSchema = z.object({
  name: z.string(),
  code: z.string(),
  description: z.string().nullable(),
  is_system_category: z.boolean().optional(),
  status: z.string().optional(),
}).strict();
const updateUserCategoriesSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  is_system_category: z.boolean().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one user categories field must be provided",
});

export type CreateUserCategoriesInput = z.input<typeof userCategoriesFieldsSchema>;
export type UpdateUserCategoriesInput = z.input<typeof updateUserCategoriesSchema>;
export type UserCategories = Selectable<UserCategoriesTable>;
export type ListUserCategoriesOptions = { limit?: number; offset?: number };

export class UserCategoriesNotFoundError extends Error {
  constructor(id: string) {
    super(`user_categories record '${id}' was not found`);
    this.name = "UserCategoriesNotFoundError";
  }
}

export function createUserCategoriesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "user_categories", {
    createSchema: userCategoriesFieldsSchema,
    updateSchema: updateUserCategoriesSchema,
    createFields: ["name", "code", "description", "is_system_category", "status"],
    updateFields: ["name", "description", "is_system_category", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UserCategoriesNotFoundError(id),
  });
}
