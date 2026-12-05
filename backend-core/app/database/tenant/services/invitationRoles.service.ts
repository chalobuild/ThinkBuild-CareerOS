import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, InvitationRolesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const invitationRolesFieldsSchema = z.object({
  invitation_id: z.string(),
  role_id: z.string(),
  scope_id: z.string(),
  include_descendant_scopes: z.boolean().optional(),
  access_valid_until: z.coerce.date().nullable().optional(),
}).strict();
const updateInvitationRolesSchema = z.object({
  invitation_id: z.string().optional(),
  role_id: z.string().optional(),
  scope_id: z.string().optional(),
  include_descendant_scopes: z.boolean().optional(),
  access_valid_until: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one invitation roles field must be provided",
});

export type CreateInvitationRolesInput = z.input<typeof invitationRolesFieldsSchema>;
export type UpdateInvitationRolesInput = z.input<typeof updateInvitationRolesSchema>;
export type InvitationRoles = Selectable<InvitationRolesTable>;
export type ListInvitationRolesOptions = { limit?: number; offset?: number };

export class InvitationRolesNotFoundError extends Error {
  constructor(id: string) {
    super(`invitation_roles record '${id}' was not found`);
    this.name = "InvitationRolesNotFoundError";
  }
}

export function createInvitationRolesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "invitation_roles", {
    createSchema: invitationRolesFieldsSchema,
    updateSchema: updateInvitationRolesSchema,
    createFields: ["invitation_id", "role_id", "scope_id", "include_descendant_scopes", "access_valid_until"],
    updateFields: ["invitation_id", "role_id", "scope_id", "include_descendant_scopes", "access_valid_until"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new InvitationRolesNotFoundError(id),
  });
}
