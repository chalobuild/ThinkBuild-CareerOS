import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AuthorizationScopesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const authorizationScopesFieldsSchema = z.object({
  parent_scope_id: z.string().nullable(),
  scope_type: z.string(),
  department_id: z.string().nullable(),
  self_user_id: z.string().nullable(),
  authorization_resource_id: z.string().nullable(),
  status: z.string().optional(),
}).strict();
const updateAuthorizationScopesSchema = z.object({
  parent_scope_id: z.string().nullable().optional(),
  scope_type: z.string().optional(),
  department_id: z.string().nullable().optional(),
  self_user_id: z.string().nullable().optional(),
  authorization_resource_id: z.string().nullable().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one authorization scopes field must be provided",
});

export type CreateAuthorizationScopesInput = z.input<typeof authorizationScopesFieldsSchema>;
export type UpdateAuthorizationScopesInput = z.input<typeof updateAuthorizationScopesSchema>;
export type AuthorizationScopes = Selectable<AuthorizationScopesTable>;
export type ListAuthorizationScopesOptions = { limit?: number; offset?: number };

export class AuthorizationScopesNotFoundError extends Error {
  constructor(id: string) {
    super(`authorization_scopes record '${id}' was not found`);
    this.name = "AuthorizationScopesNotFoundError";
  }
}

export function createAuthorizationScopesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "authorization_scopes", {
    createSchema: authorizationScopesFieldsSchema,
    updateSchema: updateAuthorizationScopesSchema,
    createFields: ["parent_scope_id", "scope_type", "department_id", "self_user_id", "authorization_resource_id", "status"],
    updateFields: ["parent_scope_id", "scope_type", "department_id", "self_user_id", "authorization_resource_id", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AuthorizationScopesNotFoundError(id),
  });
}
