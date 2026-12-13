import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, PlatformUserRolesTable } from "../../../database";

const platformUserRolesFieldsSchema = z.object({
  identity_id: z.uuid(),
  role_id: z.uuid(),
  assigned_by: z.string().trim().nullable(),
  status: z.string().trim().min(1).optional(),
  valid_from: z.coerce.date().optional(),
  valid_until: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updatePlatformUserRolesSchema = z.object({
  status: z.string().trim().min(1).optional(),
  valid_until: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one platform user roles field must be provided",
});

const listPlatformUserRolesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreatePlatformUserRolesInput = z.input<typeof platformUserRolesFieldsSchema>;
export type UpdatePlatformUserRolesInput = z.input<typeof updatePlatformUserRolesSchema>;
export type ListPlatformUserRolesOptions = z.input<typeof listPlatformUserRolesSchema>;
export type PlatformUserRoles = Selectable<PlatformUserRolesTable>;

export class PlatformUserRolesNotFoundError extends Error {
  constructor(id: string) {
    super(`platform_user_roles record '${id}' was not found`);
    this.name = "PlatformUserRolesNotFoundError";
  }
}

export function createPlatformUserRolesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreatePlatformUserRolesInput): Promise<PlatformUserRoles> {
      const record = platformUserRolesFieldsSchema.parse(input);
      const values: Insertable<PlatformUserRolesTable> = {
        identity_id: record.identity_id,
        role_id: record.role_id,
        assigned_by: record.assigned_by,
        status: record.status,
        valid_from: record.valid_from,
        valid_until: record.valid_until,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("platform_user_roles").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<PlatformUserRoles> {
      const record = await db.selectFrom("platform_user_roles").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new PlatformUserRolesNotFoundError(id);
      return record;
    },

    async list(options: ListPlatformUserRolesOptions = {}): Promise<PlatformUserRoles[]> {
      const { limit, offset } = listPlatformUserRolesSchema.parse(options);
      return db.selectFrom("platform_user_roles").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdatePlatformUserRolesInput): Promise<PlatformUserRoles> {
      const record = updatePlatformUserRolesSchema.parse(input);
      const changes: Updateable<PlatformUserRolesTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.valid_until === undefined ? {} : { valid_until: record.valid_until }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("platform_user_roles").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new PlatformUserRolesNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<PlatformUserRoles> {
      throw new Error("platform_user_roles records cannot be hard-deleted");
      
    },
  };
}
