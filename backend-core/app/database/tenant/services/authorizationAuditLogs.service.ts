import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AuthorizationAuditLogsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const authorizationAuditLogsFieldsSchema = z.object({
  actor_identity_id: z.string().nullable(),
  actor_user_id: z.string().nullable(),
  target_user_id: z.string().nullable(),
  role_id: z.string().nullable(),
  scope_id: z.string().nullable(),
  support_grant_id: z.string().nullable(),
  event_type: z.string(),
  event_status: z.string(),
  resource_type: z.string().nullable(),
  resource_id: z.string().nullable(),
  permission_code: z.string().nullable(),
  previous_state: z.json().nullable().optional(),
  new_state: z.json().nullable().optional(),
  correlation_id: z.string(),
}).strict();
const updateAuthorizationAuditLogsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AuthorizationAuditLogs records cannot be updated" },
);

export type CreateAuthorizationAuditLogsInput = z.input<typeof authorizationAuditLogsFieldsSchema>;
export type UpdateAuthorizationAuditLogsInput = z.input<typeof updateAuthorizationAuditLogsSchema>;
export type AuthorizationAuditLogs = Selectable<AuthorizationAuditLogsTable>;
export type ListAuthorizationAuditLogsOptions = { limit?: number; offset?: number };

export class AuthorizationAuditLogsNotFoundError extends Error {
  constructor(id: string) {
    super(`authorization_audit_logs record '${id}' was not found`);
    this.name = "AuthorizationAuditLogsNotFoundError";
  }
}

export function createAuthorizationAuditLogsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "authorization_audit_logs", {
    createSchema: authorizationAuditLogsFieldsSchema,
    updateSchema: updateAuthorizationAuditLogsSchema,
    createFields: ["actor_identity_id", "actor_user_id", "target_user_id", "role_id", "scope_id", "support_grant_id", "event_type", "event_status", "resource_type", "resource_id", "permission_code", "previous_state", "new_state", "correlation_id"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AuthorizationAuditLogsNotFoundError(id),
  });
}
