import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, IdentityProvidersTable } from "../../../database";

const identityProvidersFieldsSchema = z.object({
  identity_id: z.uuid(),
  issuer: z.string().trim().min(1),
  provider_subject: z.string().trim().min(1),
  first_provider_id: z.string().trim().min(1),
  linked_at: z.coerce.date().optional(),
  last_used_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateIdentityProvidersSchema = z.object({
  last_used_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one identity providers field must be provided",
});

const listIdentityProvidersSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateIdentityProvidersInput = z.input<typeof identityProvidersFieldsSchema>;
export type UpdateIdentityProvidersInput = z.input<typeof updateIdentityProvidersSchema>;
export type ListIdentityProvidersOptions = z.input<typeof listIdentityProvidersSchema>;
export type IdentityProviders = Selectable<IdentityProvidersTable>;

export class IdentityProvidersNotFoundError extends Error {
  constructor(id: string) {
    super(`identity_providers record '${id}' was not found`);
    this.name = "IdentityProvidersNotFoundError";
  }
}

export function createIdentityProvidersService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateIdentityProvidersInput): Promise<IdentityProviders> {
      const record = identityProvidersFieldsSchema.parse(input);
      const values: Insertable<IdentityProvidersTable> = {
        identity_id: record.identity_id,
        issuer: record.issuer,
        provider_subject: record.provider_subject,
        first_provider_id: record.first_provider_id,
        linked_at: record.linked_at,
        last_used_at: record.last_used_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("identity_providers").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<IdentityProviders> {
      const record = await db.selectFrom("identity_providers").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new IdentityProvidersNotFoundError(id);
      return record;
    },

    async list(options: ListIdentityProvidersOptions = {}): Promise<IdentityProviders[]> {
      const { limit, offset } = listIdentityProvidersSchema.parse(options);
      return db.selectFrom("identity_providers").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateIdentityProvidersInput): Promise<IdentityProviders> {
      const record = updateIdentityProvidersSchema.parse(input);
      const changes: Updateable<IdentityProvidersTable> = {
        ...(record.last_used_at === undefined ? {} : { last_used_at: record.last_used_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("identity_providers").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new IdentityProvidersNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<IdentityProviders> {
      throw new Error("identity_providers records cannot be hard-deleted");
      
    },
  };
}
