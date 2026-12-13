import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { IdentitiesTable, PlatformDatabase } from "../../../database";

const identitiesSchemaFields = z.object({
    status: z.string().trim().min(1).max(255).optional(),
    first_name: z.string().trim().min(1).max(255),
    last_name: z.string().trim().min(1).max(255),
    avatar_url: z.string().trim().min(1).max(255),
});

const updateIdentitySchema = identitiesSchemaFields.partial().refine(
  (fields) => Object.keys(fields).length > 0,
  { message: "At least one identity field must be provided" },
);

const listIdentitiesSchema = z.object({
  status: z.string().trim().min(1).max(255).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateIdentityInput = z.infer<typeof identitiesSchemaFields>;
export type UpdateIdentityInput = z.infer<typeof updateIdentitySchema>;
export type ListIdentitiesOptions = z.input<typeof listIdentitiesSchema>;
export type Identity = Selectable<IdentitiesTable>;

export class IdentityNotFoundError extends Error {
  constructor(id: string) {
    super(`Identity '${id}' was not found`);
    this.name = "IdentityNotFoundError";
  }
}

export function createIdentitiesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateIdentityInput): Promise<Identity> {
      const identity = identitiesSchemaFields.parse(input);
      const values: Insertable<IdentitiesTable> = {
        first_name: identity.first_name,
        last_name: identity.last_name,
        avatar_url: identity.avatar_url,
        ...(identity.status === undefined ? {} : { status: identity.status }),
      };

      return db
        .insertInto("identities")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<Identity> {
      const identity = await db
        .selectFrom("identities")
        .selectAll()
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .executeTakeFirst();

      if (!identity) {
        throw new IdentityNotFoundError(id);
      }

      return identity;
    },

    async list(options: ListIdentitiesOptions = {}): Promise<Identity[]> {
      const { status, limit, offset } = listIdentitiesSchema.parse(options);
      let query = db
        .selectFrom("identities")
        .selectAll()
        .where("deleted_at", "is", null);

      if (status !== undefined) {
        query = query.where("status", "=", status);
      }

      return query
        .orderBy("created_at")
        .orderBy("id")
        .limit(limit)
        .offset(offset)
        .execute();
    },

    async update(id: string, input: UpdateIdentityInput): Promise<Identity> {
      const identity = updateIdentitySchema.parse(input);
      const changes: Updateable<IdentitiesTable> = {
        ...(identity.status === undefined ? {} : { status: identity.status }),
        ...(identity.first_name === undefined
          ? {}
          : { first_name: identity.first_name }),
        ...(identity.last_name === undefined
          ? {}
          : { last_name: identity.last_name }),
        ...(identity.avatar_url === undefined
          ? {}
          : { avatar_url: identity.avatar_url }),
        updated_at: new Date(),
      };

      const updated = await db
        .updateTable("identities")
        .set(changes)
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new IdentityNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<Identity> {
      const deletedAt = new Date();
      const deleted = await db
        .updateTable("identities")
        .set({
          deleted_at: deletedAt,
          updated_at: deletedAt,
        })
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .returningAll()
        .executeTakeFirst();

      if (!deleted) {
        throw new IdentityNotFoundError(id);
      }

      return deleted;
    },
  };
}