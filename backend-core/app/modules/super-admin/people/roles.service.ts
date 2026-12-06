import { platformDb } from "../../../config/database";

export async function listPlatformRoles() {
  const [roles, perms] = await Promise.all([
    platformDb
      .selectFrom("platform_roles")
      .select(["id", "name", "code", "description", "is_system_role", "status"])
      .orderBy("name", "asc")
      .execute(),
    platformDb
      .selectFrom("platform_role_permissions as prp")
      .innerJoin("platform_permissions as pp", "pp.id", "prp.permission_id")
      .select(["prp.role_id", "pp.code"])
      .execute(),
  ]);

  const permMap = new Map<string, string[]>();
  for (const p of perms) {
    const arr = permMap.get(p.role_id) ?? [];
    arr.push(p.code);
    permMap.set(p.role_id, arr);
  }

  return roles.map((r) => ({ ...r, scopes: permMap.get(r.id) ?? [] }));
}

export async function listPlatformPermissions() {
  return platformDb
    .selectFrom("platform_permissions")
    .select(["id", "code", "resource", "action", "description", "status"])
    .orderBy("resource", "asc")
    .execute();
}

export async function assignRoleToOperator(
  identityId: string,
  roleId: string,
  assignedBy: string | null = null
) {
  return platformDb
    .insertInto("platform_user_roles")
    .values({
      identity_id: identityId,
      role_id: roleId,
      assigned_by: assignedBy,
      status: "active",
    })
    .returning(["id", "identity_id", "role_id", "status", "valid_from"])
    .executeTakeFirstOrThrow();
}
