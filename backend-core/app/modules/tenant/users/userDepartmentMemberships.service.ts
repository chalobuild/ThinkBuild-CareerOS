import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UserDepartmentMembershipsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const userDepartmentMembershipsFieldsSchema = z.object({
  user_id: z.string(),
  department_id: z.string(),
  membership_type: z.string(),
  is_primary: z.boolean().optional(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
  assigned_by_identity_id: z.string().nullable(),
}).strict();
const updateUserDepartmentMembershipsSchema = z.object({
  user_id: z.string().optional(),
  department_id: z.string().optional(),
  membership_type: z.string().optional(),
  is_primary: z.boolean().optional(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
  assigned_by_identity_id: z.string().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one user department memberships field must be provided",
});

export type CreateUserDepartmentMembershipsInput = z.input<typeof userDepartmentMembershipsFieldsSchema>;
export type UpdateUserDepartmentMembershipsInput = z.input<typeof updateUserDepartmentMembershipsSchema>;
export type UserDepartmentMemberships = Selectable<UserDepartmentMembershipsTable>;
export type ListUserDepartmentMembershipsOptions = { limit?: number; offset?: number };

export class UserDepartmentMembershipsNotFoundError extends Error {
  constructor(id: string) {
    super(`user_department_memberships record '${id}' was not found`);
    this.name = "UserDepartmentMembershipsNotFoundError";
  }
}

export function createUserDepartmentMembershipsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "user_department_memberships", {
    createSchema: userDepartmentMembershipsFieldsSchema,
    updateSchema: updateUserDepartmentMembershipsSchema,
    createFields: ["user_id", "department_id", "membership_type", "is_primary", "status", "valid_from", "valid_until", "assigned_by_identity_id"],
    updateFields: ["user_id", "department_id", "membership_type", "is_primary", "status", "valid_from", "valid_until", "assigned_by_identity_id"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UserDepartmentMembershipsNotFoundError(id),
  });
}
