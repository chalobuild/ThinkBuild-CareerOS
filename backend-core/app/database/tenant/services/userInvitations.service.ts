import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, UserInvitationsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const userInvitationsFieldsSchema = z.object({
  invited_email: z.string(),
  created_by_identity_id: z.string().nullable(),
  accepted_user_id: z.string().nullable(),
  status: z.string().optional(),
  expires_at: z.coerce.date(),
  accepted_at: z.coerce.date().nullable().optional(),
}).strict();
const updateUserInvitationsSchema = z.object({
  invited_email: z.string().optional(),
  created_by_identity_id: z.string().nullable().optional(),
  accepted_user_id: z.string().nullable().optional(),
  status: z.string().optional(),
  expires_at: z.coerce.date().optional(),
  accepted_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one user invitations field must be provided",
});

export type CreateUserInvitationsInput = z.input<typeof userInvitationsFieldsSchema>;
export type UpdateUserInvitationsInput = z.input<typeof updateUserInvitationsSchema>;
export type UserInvitations = Selectable<UserInvitationsTable>;
export type ListUserInvitationsOptions = { limit?: number; offset?: number };

export class UserInvitationsNotFoundError extends Error {
  constructor(id: string) {
    super(`user_invitations record '${id}' was not found`);
    this.name = "UserInvitationsNotFoundError";
  }
}

export function createUserInvitationsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "user_invitations", {
    createSchema: userInvitationsFieldsSchema,
    updateSchema: updateUserInvitationsSchema,
    createFields: ["invited_email", "created_by_identity_id", "accepted_user_id", "status", "expires_at", "accepted_at"],
    updateFields: ["invited_email", "created_by_identity_id", "accepted_user_id", "status", "expires_at", "accepted_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new UserInvitationsNotFoundError(id),
  });
}
