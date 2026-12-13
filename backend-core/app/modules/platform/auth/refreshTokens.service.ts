import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, RefreshTokensTable } from "../../../database";

const refreshTokensFieldsSchema = z.object({
  session_id: z.uuid(),
  parent_token_id: z.uuid().nullable(),
  token_family_id: z.uuid(),
  token_hash: z.string().trim().min(1),
  issued_at: z.coerce.date().optional(),
  expires_at: z.coerce.date(),
  consumed_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateRefreshTokensSchema = z.object({
  consumed_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one refresh tokens field must be provided",
});

const listRefreshTokensSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateRefreshTokensInput = z.input<typeof refreshTokensFieldsSchema>;
export type UpdateRefreshTokensInput = z.input<typeof updateRefreshTokensSchema>;
export type ListRefreshTokensOptions = z.input<typeof listRefreshTokensSchema>;
export type RefreshTokens = Selectable<RefreshTokensTable>;

export class RefreshTokensNotFoundError extends Error {
  constructor(id: string) {
    super(`refresh_tokens record '${id}' was not found`);
    this.name = "RefreshTokensNotFoundError";
  }
}

export function createRefreshTokensService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateRefreshTokensInput): Promise<RefreshTokens> {
      const record = refreshTokensFieldsSchema.parse(input);
      const values: Insertable<RefreshTokensTable> = {
        session_id: record.session_id,
        parent_token_id: record.parent_token_id,
        token_family_id: record.token_family_id,
        token_hash: record.token_hash,
        issued_at: record.issued_at,
        expires_at: record.expires_at,
        consumed_at: record.consumed_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("refresh_tokens").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<RefreshTokens> {
      const record = await db.selectFrom("refresh_tokens").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new RefreshTokensNotFoundError(id);
      return record;
    },

    async list(options: ListRefreshTokensOptions = {}): Promise<RefreshTokens[]> {
      const { limit, offset } = listRefreshTokensSchema.parse(options);
      return db.selectFrom("refresh_tokens").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateRefreshTokensInput): Promise<RefreshTokens> {
      const record = updateRefreshTokensSchema.parse(input);
      const changes: Updateable<RefreshTokensTable> = {
        ...(record.consumed_at === undefined ? {} : { consumed_at: record.consumed_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        
      };
      const updated = await db.updateTable("refresh_tokens").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new RefreshTokensNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<RefreshTokens> {
      throw new Error("refresh_tokens records cannot be hard-deleted");
      
    },
  };
}
