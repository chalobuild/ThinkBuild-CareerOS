import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AuthorizationResourcesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const authorizationResourcesFieldsSchema = z.object({
  parent_resource_id: z.string().nullable(),
  resource_type: z.string(),
  business_resource_id: z.string(),
  status: z.string().optional(),
}).strict();
const updateAuthorizationResourcesSchema = z.object({
  parent_resource_id: z.string().nullable().optional(),
  resource_type: z.string().optional(),
  business_resource_id: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one authorization resources field must be provided",
});

export type CreateAuthorizationResourcesInput = z.input<typeof authorizationResourcesFieldsSchema>;
export type UpdateAuthorizationResourcesInput = z.input<typeof updateAuthorizationResourcesSchema>;
export type AuthorizationResources = Selectable<AuthorizationResourcesTable>;
export type ListAuthorizationResourcesOptions = { limit?: number; offset?: number };

export class AuthorizationResourcesNotFoundError extends Error {
  constructor(id: string) {
    super(`authorization_resources record '${id}' was not found`);
    this.name = "AuthorizationResourcesNotFoundError";
  }
}

export function createAuthorizationResourcesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "authorization_resources", {
    createSchema: authorizationResourcesFieldsSchema,
    updateSchema: updateAuthorizationResourcesSchema,
    createFields: ["parent_resource_id", "resource_type", "business_resource_id", "status"],
    updateFields: ["parent_resource_id", "resource_type", "business_resource_id", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AuthorizationResourcesNotFoundError(id),
  });
}
