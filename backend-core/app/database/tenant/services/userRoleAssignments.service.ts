import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UserRoleAssignmentsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const userRoleAssignmentsFieldsSchema = z.object({
  user_id: z.string(),
  role_id: z.string(),
  scope_id: z.string(),
  assigned_by_identity_id: z.string().nullable(),
  include_descendant_scopes: z.boolean().optional(),
  assignment_source: z.string(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict();
const updateUserRoleAssignmentsSchema = z.object({
  user_id: z.string().optional(),
  role_id: z.string().optional(),
  scope_id: z.string().optional(),
  assigned_by_identity_id: z.string().nullable().optional(),
  include_descendant_scopes: z.boolean().optional(),
  assignment_source: z.string().optional(),
  status: z.string().optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one user role assignments field must be provided",
});

export type CreateUserRoleAssignmentsInput = z.input<typeof userRoleAssignmentsFieldsSchema>;
export type UpdateUserRoleAssignmentsInput = z.input<typeof updateUserRoleAssignmentsSchema>;
export type UserRoleAssignments = Selectable<UserRoleAssignmentsTable>;
export type ListUserRoleAssignmentsOptions = { limit?: number; offset?: number };

export class UserRoleAssignmentsNotFoundError extends Error {
  constructor(id: string) {
    super(`user_role_assignments record '${id}' was not found`);
    this.name = "UserRoleAssignmentsNotFoundError";
  }
}

export function createUserRoleAssignmentsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "user_role_assignments", {
    createSchema: userRoleAssignmentsFieldsSchema,
    updateSchema: updateUserRoleAssignmentsSchema,
    createFields: ["user_id", "role_id", "scope_id", "assigned_by_identity_id", "include_descendant_scopes", "assignment_source", "status", "valid_from", "valid_until", "revoked_at"],
    updateFields: ["user_id", "role_id", "scope_id", "assigned_by_identity_id", "include_descendant_scopes", "assignment_source", "status", "valid_from", "valid_until", "revoked_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UserRoleAssignmentsNotFoundError(id),
  });
}
