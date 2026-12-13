import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, IdentityIdentifiersTable } from "../../../database";

const identityIdentifiersFieldsSchema = z.object({
  identity_id: z.uuid(),
  identifier_type: z.string().trim().min(1),
  lookup_hmac: z.string().trim().min(1),
  hmac_key_version: z.number().int(),
  verified_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
  is_primary: z.boolean().optional(),
}).strict();
const updateIdentityIdentifiersSchema = z.object({
  verified_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
  is_primary: z.boolean().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one identity identifiers field must be provided",
});

const listIdentityIdentifiersSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateIdentityIdentifiersInput = z.input<typeof identityIdentifiersFieldsSchema>;
export type UpdateIdentityIdentifiersInput = z.input<typeof updateIdentityIdentifiersSchema>;
export type ListIdentityIdentifiersOptions = z.input<typeof listIdentityIdentifiersSchema>;
export type IdentityIdentifiers = Selectable<IdentityIdentifiersTable>;

export class IdentityIdentifiersNotFoundError extends Error {
  constructor(id: string) {
    super(`identity_identifiers record '${id}' was not found`);
    this.name = "IdentityIdentifiersNotFoundError";
  }
}

export function createIdentityIdentifiersService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateIdentityIdentifiersInput): Promise<IdentityIdentifiers> {
      const record = identityIdentifiersFieldsSchema.parse(input);
      const values: Insertable<IdentityIdentifiersTable> = {
        identity_id: record.identity_id,
        identifier_type: record.identifier_type,
        lookup_hmac: record.lookup_hmac,
        hmac_key_version: record.hmac_key_version,
        verified_at: record.verified_at,
        revoked_at: record.revoked_at,
        is_primary: record.is_primary,
      };
      return db.insertInto("identity_identifiers").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<IdentityIdentifiers> {
      const record = await db.selectFrom("identity_identifiers").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new IdentityIdentifiersNotFoundError(id);
      return record;
    },

    async list(options: ListIdentityIdentifiersOptions = {}): Promise<IdentityIdentifiers[]> {
      const { limit, offset } = listIdentityIdentifiersSchema.parse(options);
      return db.selectFrom("identity_identifiers").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateIdentityIdentifiersInput): Promise<IdentityIdentifiers> {
      const record = updateIdentityIdentifiersSchema.parse(input);
      const changes: Updateable<IdentityIdentifiersTable> = {
        ...(record.verified_at === undefined ? {} : { verified_at: record.verified_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        ...(record.is_primary === undefined ? {} : { is_primary: record.is_primary }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("identity_identifiers").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new IdentityIdentifiersNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<IdentityIdentifiers> {
      throw new Error("identity_identifiers records cannot be hard-deleted");
      
    },
  };
}
