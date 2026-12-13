import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, PlatformRolesTable } from "../../../database";

const platformRoleFieldsSchema = z.object({
  name: z.string().trim().min(1).max(255),
  code: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  is_system_role: z.boolean().optional(),
  is_editable: z.boolean().optional(),
  status: z.string().trim().min(1).max(50).optional(),
});

const updatePlatformRoleSchema = platformRoleFieldsSchema
  .partial()
  .omit({ code: true, is_system_role: true })
  .refine((fields) => Object.keys(fields).length > 0, {
    message: "At least one platform role field must be provided",
  });

const listPlatformRolesSchema = z.object({
  status: z.string().trim().min(1).max(50).optional(),
  is_system_role: z.boolean().optional(),
  is_editable: z.boolean().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreatePlatformRoleInput = z.infer<
  typeof platformRoleFieldsSchema
>;
export type UpdatePlatformRoleInput = z.infer<typeof updatePlatformRoleSchema>;
export type ListPlatformRolesOptions = z.input<typeof listPlatformRolesSchema>;
export type PlatformRole = Selectable<PlatformRolesTable>;

export class PlatformRoleNotFoundError extends Error {
  constructor(id: string) {
    super(`Platform role '${id}' was not found`);
    this.name = "PlatformRoleNotFoundError";
  }
}

export function createPlatformRolesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreatePlatformRoleInput): Promise<PlatformRole> {
      const role = platformRoleFieldsSchema.parse(input);
      const values: Insertable<PlatformRolesTable> = {
        name: role.name,
        code: role.code,
        ...(role.description === undefined
          ? {}
          : { description: role.description }),
        ...(role.is_system_role === undefined
          ? {}
          : { is_system_role: role.is_system_role }),
        ...(role.is_editable === undefined
          ? {}
          : { is_editable: role.is_editable }),
        ...(role.status === undefined ? {} : { status: role.status }),
      };

      return db
        .insertInto("platform_roles")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<PlatformRole> {
      const role = await db
        .selectFrom("platform_roles")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!role) {
        throw new PlatformRoleNotFoundError(id);
      }

      return role;
    },

    async list(options: ListPlatformRolesOptions = {}): Promise<PlatformRole[]> {
      const { status, is_system_role, is_editable, limit, offset } =
        listPlatformRolesSchema.parse(options);
      let query = db.selectFrom("platform_roles").selectAll();

      if (status !== undefined) {
        query = query.where("status", "=", status);
      }
      if (is_system_role !== undefined) {
        query = query.where("is_system_role", "=", is_system_role);
      }
      if (is_editable !== undefined) {
        query = query.where("is_editable", "=", is_editable);
      }

      return query
        .orderBy("name")
        .orderBy("id")
        .limit(limit)
        .offset(offset)
        .execute();
    },

    async update(
      id: string,
      input: UpdatePlatformRoleInput,
    ): Promise<PlatformRole> {
      const role = updatePlatformRoleSchema.parse(input);
      const changes: Updateable<PlatformRolesTable> = {
        ...(role.name === undefined ? {} : { name: role.name }),
        ...(role.description === undefined
          ? {}
          : { description: role.description }),
        ...(role.is_editable === undefined
          ? {}
          : { is_editable: role.is_editable }),
        ...(role.status === undefined ? {} : { status: role.status }),
        updated_at: new Date(),
      };

      const updated = await db
        .updateTable("platform_roles")
        .set(changes)
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new PlatformRoleNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<PlatformRole> {
      const deleted = await db
        .deleteFrom("platform_roles")
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!deleted) {
        throw new PlatformRoleNotFoundError(id);
      }

      return deleted;
    },
  };
}