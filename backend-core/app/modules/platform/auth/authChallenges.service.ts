import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, AuthChallengesTable } from "../../../database";

const authChallengesFieldsSchema = z.object({
  identity_id: z.uuid().nullable(),
  college_id: z.uuid().nullable(),
  challenge_type: z.string().trim().min(1),
  destination_hmac: z.string().trim().nullable(),
  challenge_hash: z.string().trim().min(1),
  attempt_count: z.number().int().optional(),
  max_attempts: z.number().int().optional(),
  status: z.string().trim().min(1).optional(),
  expires_at: z.coerce.date(),
  consumed_at: z.coerce.date().nullable(),
}).strict();
const updateAuthChallengesSchema = z.object({
  attempt_count: z.number().int().optional(),
  status: z.string().trim().min(1).optional(),
  consumed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one auth challenges field must be provided",
});

const listAuthChallengesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateAuthChallengesInput = z.input<typeof authChallengesFieldsSchema>;
export type UpdateAuthChallengesInput = z.input<typeof updateAuthChallengesSchema>;
export type ListAuthChallengesOptions = z.input<typeof listAuthChallengesSchema>;
export type AuthChallenges = Selectable<AuthChallengesTable>;

export class AuthChallengesNotFoundError extends Error {
  constructor(id: string) {
    super(`auth_challenges record '${id}' was not found`);
    this.name = "AuthChallengesNotFoundError";
  }
}

export function createAuthChallengesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateAuthChallengesInput): Promise<AuthChallenges> {
      const record = authChallengesFieldsSchema.parse(input);
      const values: Insertable<AuthChallengesTable> = {
        identity_id: record.identity_id,
        college_id: record.college_id,
        challenge_type: record.challenge_type,
        destination_hmac: record.destination_hmac,
        challenge_hash: record.challenge_hash,
        attempt_count: record.attempt_count,
        max_attempts: record.max_attempts,
        status: record.status,
        expires_at: record.expires_at,
        consumed_at: record.consumed_at,
      };
      return db.insertInto("auth_challenges").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<AuthChallenges> {
      const record = await db.selectFrom("auth_challenges").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new AuthChallengesNotFoundError(id);
      return record;
    },

    async list(options: ListAuthChallengesOptions = {}): Promise<AuthChallenges[]> {
      const { limit, offset } = listAuthChallengesSchema.parse(options);
      return db.selectFrom("auth_challenges").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateAuthChallengesInput): Promise<AuthChallenges> {
      const record = updateAuthChallengesSchema.parse(input);
      const changes: Updateable<AuthChallengesTable> = {
        ...(record.attempt_count === undefined ? {} : { attempt_count: record.attempt_count }),
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.consumed_at === undefined ? {} : { consumed_at: record.consumed_at }),
        
      };
      const updated = await db.updateTable("auth_challenges").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new AuthChallengesNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<AuthChallenges> {
      throw new Error("auth_challenges records cannot be hard-deleted");
      
    },
  };
}
