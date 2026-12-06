import { platformDb } from "../../../config/database";
import { createAdminByEmail } from "../auth/auth.service";

export async function listPlatformTeam() {
  return platformDb
    .selectFrom("platform_users as pu")
    .leftJoin("platform_user_roles as pur", (join) =>
      join.onRef("pur.identity_id", "=", "pu.identity_id").on("pur.status", "=", "active")
    )
    .leftJoin("platform_roles as pr", "pr.id", "pur.role_id")
    .select([
      "pu.id",
      "pu.identity_id",
      "pu.display_name",
      "pu.email",
      "pu.status",
      "pr.name as role_name",
      "pr.code as role_code",
    ])
    .orderBy("pu.created_at", "asc")
    .execute();
}

export { createAdminByEmail as invitePlatformOperator };

export async function updateOperatorStatus(
  platformUserId: string,
  status: "active" | "suspended"
) {
  const updated = await platformDb
    .updateTable("platform_users")
    .set({ status, updated_at: new Date() })
    .where("id", "=", platformUserId)
    .returning(["id", "display_name", "email", "status"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Platform operator '${platformUserId}' not found`);
  return updated;
}
