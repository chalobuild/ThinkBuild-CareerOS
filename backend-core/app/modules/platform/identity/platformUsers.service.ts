import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, PlatformUsersTable } from "../../../database";

const platformUsersFieldsSchema = z.object({
  identity_id: z.uuid(),
  display_name: z.string().trim().min(1),
  email: z.string().trim().min(1),
  status: z.string().trim().min(1).optional(),
}).strict();
const updatePlatformUsersSchema = z.object({
  display_name: z.string().trim().min(1).optional(),
  email: z.string().trim().min(1).optional(),
  status: z.string().trim().min(1).optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one platform users field must be provided",
});

const listPlatformUsersSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreatePlatformUsersInput = z.input<typeof platformUsersFieldsSchema>;
export type UpdatePlatformUsersInput = z.input<typeof updatePlatformUsersSchema>;
export type ListPlatformUsersOptions = z.input<typeof listPlatformUsersSchema>;
export type PlatformUsers = Selectable<PlatformUsersTable>;

export class PlatformUsersNotFoundError extends Error {
  constructor(id: string) {
    super(`platform_users record '${id}' was not found`);
    this.name = "PlatformUsersNotFoundError";
  }
}

export function createPlatformUsersService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreatePlatformUsersInput): Promise<PlatformUsers> {
      const record = platformUsersFieldsSchema.parse(input);
      const values: Insertable<PlatformUsersTable> = {
        identity_id: record.identity_id,
        display_name: record.display_name,
        email: record.email,
        status: record.status,
      };
      return db.insertInto("platform_users").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<PlatformUsers> {
      const record = await db.selectFrom("platform_users").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new PlatformUsersNotFoundError(id);
      return record;
    },

    async list(options: ListPlatformUsersOptions = {}): Promise<PlatformUsers[]> {
      const { limit, offset } = listPlatformUsersSchema.parse(options);
      return db.selectFrom("platform_users").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdatePlatformUsersInput): Promise<PlatformUsers> {
      const record = updatePlatformUsersSchema.parse(input);
      const changes: Updateable<PlatformUsersTable> = {
        ...(record.display_name === undefined ? {} : { display_name: record.display_name }),
        ...(record.email === undefined ? {} : { email: record.email }),
        ...(record.status === undefined ? {} : { status: record.status }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("platform_users").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new PlatformUsersNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<PlatformUsers> {
      const deleted = await db.deleteFrom("platform_users").where("id", "=", id).returningAll().executeTakeFirst();
      if (!deleted) throw new PlatformUsersNotFoundError(id);
      return deleted;
    },
  };
}
