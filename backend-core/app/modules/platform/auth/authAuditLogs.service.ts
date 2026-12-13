import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, AuthAuditLogsTable } from "../../../database";

const authAuditLogsFieldsSchema = z.object({
  identity_id: z.uuid().nullable(),
  college_id: z.uuid().nullable(),
  session_id: z.uuid().nullable(),
  event_type: z.string().trim().min(1),
  event_status: z.string().trim().min(1),
  ip_address: z.string().trim().nullable(),
  user_agent: z.string().trim().nullable(),
  correlation_id: z.string().trim().min(1),
  metadata: z.json().transform((value) => JSON.stringify(value)).optional(),
}).strict();
const updateAuthAuditLogsSchema = z.object({}).strict().refine(
  () => false,
  { message: "AuthAuditLogs records cannot be updated" },
);

const listAuthAuditLogsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateAuthAuditLogsInput = z.input<typeof authAuditLogsFieldsSchema>;
export type UpdateAuthAuditLogsInput = z.input<typeof updateAuthAuditLogsSchema>;
export type ListAuthAuditLogsOptions = z.input<typeof listAuthAuditLogsSchema>;
export type AuthAuditLogs = Selectable<AuthAuditLogsTable>;

export class AuthAuditLogsNotFoundError extends Error {
  constructor(id: string) {
    super(`auth_audit_logs record '${id}' was not found`);
    this.name = "AuthAuditLogsNotFoundError";
  }
}

export function createAuthAuditLogsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateAuthAuditLogsInput): Promise<AuthAuditLogs> {
      const record = authAuditLogsFieldsSchema.parse(input);
      const values: Insertable<AuthAuditLogsTable> = {
        identity_id: record.identity_id,
        college_id: record.college_id,
        session_id: record.session_id,
        event_type: record.event_type,
        event_status: record.event_status,
        ip_address: record.ip_address,
        user_agent: record.user_agent,
        correlation_id: record.correlation_id,
        metadata: record.metadata,
      };
      return db.insertInto("auth_audit_logs").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<AuthAuditLogs> {
      const record = await db.selectFrom("auth_audit_logs").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new AuthAuditLogsNotFoundError(id);
      return record;
    },

    async list(options: ListAuthAuditLogsOptions = {}): Promise<AuthAuditLogs[]> {
      const { limit, offset } = listAuthAuditLogsSchema.parse(options);
      return db.selectFrom("auth_audit_logs").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateAuthAuditLogsInput): Promise<AuthAuditLogs> {
      throw new Error("auth_audit_logs records are immutable");
      
    },

    async delete(id: string): Promise<AuthAuditLogs> {
      throw new Error("auth_audit_logs records cannot be hard-deleted");
      
    },
  };
}
