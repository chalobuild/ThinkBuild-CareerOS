import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, IdentityCredentialsTable } from "../../../database";

const identityCredentialsFieldsSchema = z.object({
  identity_id: z.uuid(),
  credential_type: z.string().trim().min(1),
  credential_hash: z.string().trim().min(1),
  algorithm: z.string().trim().min(1),
  expires_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
  last_used_at: z.coerce.date().nullable(),
}).strict();
const updateIdentityCredentialsSchema = z.object({
  expires_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
  last_used_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one identity credentials field must be provided",
});

const listIdentityCredentialsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateIdentityCredentialsInput = z.input<typeof identityCredentialsFieldsSchema>;
export type UpdateIdentityCredentialsInput = z.input<typeof updateIdentityCredentialsSchema>;
export type ListIdentityCredentialsOptions = z.input<typeof listIdentityCredentialsSchema>;
export type IdentityCredentials = Selectable<IdentityCredentialsTable>;

export class IdentityCredentialsNotFoundError extends Error {
  constructor(id: string) {
    super(`identity_credentials record '${id}' was not found`);
    this.name = "IdentityCredentialsNotFoundError";
  }
}

export function createIdentityCredentialsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateIdentityCredentialsInput): Promise<IdentityCredentials> {
      const record = identityCredentialsFieldsSchema.parse(input);
      const values: Insertable<IdentityCredentialsTable> = {
        identity_id: record.identity_id,
        credential_type: record.credential_type,
        credential_hash: record.credential_hash,
        algorithm: record.algorithm,
        expires_at: record.expires_at,
        revoked_at: record.revoked_at,
        last_used_at: record.last_used_at,
      };
      return db.insertInto("identity_credentials").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<IdentityCredentials> {
      const record = await db.selectFrom("identity_credentials").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new IdentityCredentialsNotFoundError(id);
      return record;
    },

    async list(options: ListIdentityCredentialsOptions = {}): Promise<IdentityCredentials[]> {
      const { limit, offset } = listIdentityCredentialsSchema.parse(options);
      return db.selectFrom("identity_credentials").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateIdentityCredentialsInput): Promise<IdentityCredentials> {
      const record = updateIdentityCredentialsSchema.parse(input);
      const changes: Updateable<IdentityCredentialsTable> = {
        ...(record.expires_at === undefined ? {} : { expires_at: record.expires_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        ...(record.last_used_at === undefined ? {} : { last_used_at: record.last_used_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("identity_credentials").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new IdentityCredentialsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<IdentityCredentials> {
      throw new Error("identity_credentials records cannot be hard-deleted");
      
    },
  };
}
