import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UserCategoryAssignmentsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const userCategoryAssignmentsFieldsSchema = z.object({
  user_id: z.string(),
  category_id: z.string(),
  assigned_by_identity_id: z.string().nullable(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
}).strict();
const updateUserCategoryAssignmentsSchema = z.object({
  user_id: z.string().optional(),
  category_id: z.string().optional(),
  assigned_by_identity_id: z.string().nullable().optional(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one user category assignments field must be provided",
});

export type CreateUserCategoryAssignmentsInput = z.input<typeof userCategoryAssignmentsFieldsSchema>;
export type UpdateUserCategoryAssignmentsInput = z.input<typeof updateUserCategoryAssignmentsSchema>;
export type UserCategoryAssignments = Selectable<UserCategoryAssignmentsTable>;
export type ListUserCategoryAssignmentsOptions = { limit?: number; offset?: number };

export class UserCategoryAssignmentsNotFoundError extends Error {
  constructor(id: string) {
    super(`user_category_assignments record '${id}' was not found`);
    this.name = "UserCategoryAssignmentsNotFoundError";
  }
}

export function createUserCategoryAssignmentsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "user_category_assignments", {
    createSchema: userCategoryAssignmentsFieldsSchema,
    updateSchema: updateUserCategoryAssignmentsSchema,
    createFields: ["user_id", "category_id", "assigned_by_identity_id", "status", "valid_from", "valid_until"],
    updateFields: ["user_id", "category_id", "assigned_by_identity_id", "status", "valid_from", "valid_until"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UserCategoryAssignmentsNotFoundError(id),
  });
}
