import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, AuthSessionsTable } from "../../../database";

const authSessionsFieldsSchema = z.object({
  identity_id: z.uuid(),
  membership_id: z.uuid().nullable(),
  access_grant_id: z.uuid().nullable(),
  session_context: z.string().trim().min(1),
  device_id: z.string().trim().nullable(),
  device_type: z.string().trim().nullable(),
  ip_address: z.string().trim().nullable(),
  user_agent: z.string().trim().nullable(),
  authentication_method: z.string().trim().min(1),
  mfa_verified: z.boolean().optional(),
  status: z.string().trim().min(1).optional(),
  last_active_at: z.coerce.date().optional(),
  expires_at: z.coerce.date(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateAuthSessionsSchema = z.object({
  status: z.string().trim().min(1).optional(),
  last_active_at: z.coerce.date().optional(),
  expires_at: z.coerce.date().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one auth sessions field must be provided",
});

const listAuthSessionsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateAuthSessionsInput = z.input<typeof authSessionsFieldsSchema>;
export type UpdateAuthSessionsInput = z.input<typeof updateAuthSessionsSchema>;
export type ListAuthSessionsOptions = z.input<typeof listAuthSessionsSchema>;
export type AuthSessions = Selectable<AuthSessionsTable>;

export class AuthSessionsNotFoundError extends Error {
  constructor(id: string) {
    super(`auth_sessions record '${id}' was not found`);
    this.name = "AuthSessionsNotFoundError";
  }
}

export function createAuthSessionsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateAuthSessionsInput): Promise<AuthSessions> {
      const record = authSessionsFieldsSchema.parse(input);
      const values: Insertable<AuthSessionsTable> = {
        identity_id: record.identity_id,
        membership_id: record.membership_id,
        access_grant_id: record.access_grant_id,
        session_context: record.session_context,
        device_id: record.device_id,
        device_type: record.device_type,
        ip_address: record.ip_address,
        user_agent: record.user_agent,
        authentication_method: record.authentication_method,
        mfa_verified: record.mfa_verified,
        status: record.status,
        last_active_at: record.last_active_at,
        expires_at: record.expires_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("auth_sessions").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<AuthSessions> {
      const record = await db.selectFrom("auth_sessions").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new AuthSessionsNotFoundError(id);
      return record;
    },

    async list(options: ListAuthSessionsOptions = {}): Promise<AuthSessions[]> {
      const { limit, offset } = listAuthSessionsSchema.parse(options);
      return db.selectFrom("auth_sessions").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateAuthSessionsInput): Promise<AuthSessions> {
      const record = updateAuthSessionsSchema.parse(input);
      const changes: Updateable<AuthSessionsTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.last_active_at === undefined ? {} : { last_active_at: record.last_active_at }),
        ...(record.expires_at === undefined ? {} : { expires_at: record.expires_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        
      };
      const updated = await db.updateTable("auth_sessions").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new AuthSessionsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<AuthSessions> {
      throw new Error("auth_sessions records cannot be hard-deleted");
      
    },
  };
}
