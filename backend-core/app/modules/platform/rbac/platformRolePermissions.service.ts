import type { Insertable, Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { PlatformDatabase, PlatformRolePermissionsTable } from "../../../database";

const platformRolePermissionSchema = z.object({
  role_id: z.uuid(),
  permission_id: z.uuid(),
  granted_by: z.uuid().nullable(),
}).strict();

const platformRolePermissionRoleSchema = z.uuid().optional();

const platformRolePermissionKeySchema = z.object({
  role_id: z.uuid(),
  permission_id: z.uuid(),
}).strict();

export type CreatePlatformRolePermissionInput = z.input<
  typeof platformRolePermissionSchema
>;
export type PlatformRolePermission = Selectable<PlatformRolePermissionsTable>;

export function createPlatformRolePermissionsService(
  db: Kysely<PlatformDatabase>,
) {
  return {
    async create(
      input: CreatePlatformRolePermissionInput,
    ): Promise<PlatformRolePermission> {
      const parsed = platformRolePermissionSchema.parse(input);
      const values: Insertable<PlatformRolePermissionsTable> = parsed;
      return db
        .insertInto("platform_role_permissions")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async list(roleId?: string): Promise<PlatformRolePermission[]> {
      const role_id = platformRolePermissionRoleSchema.parse(roleId);
      let query = db.selectFrom("platform_role_permissions").selectAll();
      if (role_id !== undefined) {
        query = query.where("role_id", "=", role_id);
      }
      return query.orderBy("role_id").orderBy("permission_id").execute();
    },

    async delete(
      roleId: string,
      permissionId: string,
    ): Promise<PlatformRolePermission> {
      const key = platformRolePermissionKeySchema.parse({
        role_id: roleId,
        permission_id: permissionId,
      });
      const deleted = await db
        .deleteFrom("platform_role_permissions")
        .where("role_id", "=", key.role_id)
        .where("permission_id", "=", key.permission_id)
        .returningAll()
        .executeTakeFirst();
      if (!deleted) {
        throw new Error("Platform role permission was not found");
      }
      return deleted;
    },
  };
}
