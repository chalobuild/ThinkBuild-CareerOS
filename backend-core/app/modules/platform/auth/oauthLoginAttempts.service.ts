import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, OauthLoginAttemptsTable } from "../../../database";

const oauthLoginAttemptsFieldsSchema = z.object({
  college_id: z.uuid().nullable(),
  provider_id: z.uuid(),
  state_hash: z.string().trim().min(1),
  nonce_hash: z.string().trim().min(1),
  pkce_verifier_secret_ref: z.string().trim().min(1),
  browser_binding_hash: z.string().trim().min(1),
  redirect_uri: z.string().trim().min(1),
  status: z.string().trim().min(1).optional(),
  expires_at: z.coerce.date(),
  consumed_at: z.coerce.date().nullable(),
}).strict();
const updateOauthLoginAttemptsSchema = z.object({
  status: z.string().trim().min(1).optional(),
  consumed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one oauth login attempts field must be provided",
});

const listOauthLoginAttemptsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateOauthLoginAttemptsInput = z.input<typeof oauthLoginAttemptsFieldsSchema>;
export type UpdateOauthLoginAttemptsInput = z.input<typeof updateOauthLoginAttemptsSchema>;
export type ListOauthLoginAttemptsOptions = z.input<typeof listOauthLoginAttemptsSchema>;
export type OauthLoginAttempts = Selectable<OauthLoginAttemptsTable>;

export class OauthLoginAttemptsNotFoundError extends Error {
  constructor(id: string) {
    super(`oauth_login_attempts record '${id}' was not found`);
    this.name = "OauthLoginAttemptsNotFoundError";
  }
}

export function createOauthLoginAttemptsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateOauthLoginAttemptsInput): Promise<OauthLoginAttempts> {
      const record = oauthLoginAttemptsFieldsSchema.parse(input);
      const values: Insertable<OauthLoginAttemptsTable> = {
        college_id: record.college_id,
        provider_id: record.provider_id,
        state_hash: record.state_hash,
        nonce_hash: record.nonce_hash,
        pkce_verifier_secret_ref: record.pkce_verifier_secret_ref,
        browser_binding_hash: record.browser_binding_hash,
        redirect_uri: record.redirect_uri,
        status: record.status,
        expires_at: record.expires_at,
        consumed_at: record.consumed_at,
      };
      return db.insertInto("oauth_login_attempts").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<OauthLoginAttempts> {
      const record = await db.selectFrom("oauth_login_attempts").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new OauthLoginAttemptsNotFoundError(id);
      return record;
    },

    async list(options: ListOauthLoginAttemptsOptions = {}): Promise<OauthLoginAttempts[]> {
      const { limit, offset } = listOauthLoginAttemptsSchema.parse(options);
      return db.selectFrom("oauth_login_attempts").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateOauthLoginAttemptsInput): Promise<OauthLoginAttempts> {
      const record = updateOauthLoginAttemptsSchema.parse(input);
      const changes: Updateable<OauthLoginAttemptsTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.consumed_at === undefined ? {} : { consumed_at: record.consumed_at }),
        
      };
      const updated = await db.updateTable("oauth_login_attempts").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new OauthLoginAttemptsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<OauthLoginAttempts> {
      throw new Error("oauth_login_attempts records cannot be hard-deleted");
      
    },
  };
}
