import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type {
  PlatformDatabase,
  PlatformPermissionsTable,
} from "../../../database";

const platformPermissionFieldsSchema = z.object({
  code: z.string().trim().min(1).max(150),
  resource: z.string().trim().min(1).max(100),
  action: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  status: z.string().trim().min(1).max(50).optional(),
});

const updatePlatformPermissionSchema = platformPermissionFieldsSchema
  .partial()
  .omit({ code: true })
  .refine((fields) => Object.keys(fields).length > 0, {
    message: "At least one platform permission field must be provided",
  });

const listPlatformPermissionsSchema = z.object({
  code: z.string().trim().min(1).max(150).optional(),
  resource: z.string().trim().min(1).max(100).optional(),
  action: z.string().trim().min(1).max(100).optional(),
  status: z.string().trim().min(1).max(50).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreatePlatformPermissionInput = z.infer<
  typeof platformPermissionFieldsSchema
>;
export type UpdatePlatformPermissionInput = z.infer<
  typeof updatePlatformPermissionSchema
>;
export type ListPlatformPermissionsOptions = z.input<
  typeof listPlatformPermissionsSchema
>;
export type PlatformPermission = Selectable<PlatformPermissionsTable>;

export class PlatformPermissionNotFoundError extends Error {
  constructor(id: string) {
    super(`Platform permission '${id}' was not found`);
    this.name = "PlatformPermissionNotFoundError";
  }
}

export function createPlatformPermissionsService(
  db: Kysely<PlatformDatabase>,
) {
  return {
    async create(
      input: CreatePlatformPermissionInput,
    ): Promise<PlatformPermission> {
      const permission = platformPermissionFieldsSchema.parse(input);
      const values: Insertable<PlatformPermissionsTable> = {
        code: permission.code,
        resource: permission.resource,
        action: permission.action,
        ...(permission.description === undefined
          ? {}
          : { description: permission.description }),
        ...(permission.status === undefined
          ? {}
          : { status: permission.status }),
      };

      return db
        .insertInto("platform_permissions")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<PlatformPermission> {
      const permission = await db
        .selectFrom("platform_permissions")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!permission) {
        throw new PlatformPermissionNotFoundError(id);
      }

      return permission;
    },

    async list(
      options: ListPlatformPermissionsOptions = {},
    ): Promise<PlatformPermission[]> {
      const { code, resource, action, status, limit, offset } =
        listPlatformPermissionsSchema.parse(options);
      let query = db.selectFrom("platform_permissions").selectAll();

      if (code !== undefined) {
        query = query.where("code", "=", code);
      }
      if (resource !== undefined) {
        query = query.where("resource", "=", resource);
      }
      if (action !== undefined) {
        query = query.where("action", "=", action);
      }
      if (status !== undefined) {
        query = query.where("status", "=", status);
      }

      return query
        .orderBy("code")
        .orderBy("id")
        .limit(limit)
        .offset(offset)
        .execute();
    },

    async update(
      id: string,
      input: UpdatePlatformPermissionInput,
    ): Promise<PlatformPermission> {
      const permission = updatePlatformPermissionSchema.parse(input);
      const changes: Updateable<PlatformPermissionsTable> = {
        ...(permission.resource === undefined
          ? {}
          : { resource: permission.resource }),
        ...(permission.action === undefined
          ? {}
          : { action: permission.action }),
        ...(permission.description === undefined
          ? {}
          : { description: permission.description }),
        ...(permission.status === undefined
          ? {}
          : { status: permission.status }),
      };

      const updated = await db
        .updateTable("platform_permissions")
        .set(changes)
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new PlatformPermissionNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<PlatformPermission> {
      const deleted = await db
        .deleteFrom("platform_permissions")
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!deleted) {
        throw new PlatformPermissionNotFoundError(id);
      }

      return deleted;
    },
  };
}