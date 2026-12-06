import { Response, NextFunction } from "express";
import type { TenantAuthRequest } from "./tenantAuth.middleware";
import { getTenantDb } from "../../database/tenantDb.helper";


export function requireTenantRole(allowedRoleCodes: string[]) {
  return async (req: TenantAuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return res.status(401).json({ success: false, error: "Unauthorized" });
      }

      const tenantDb = await getTenantDb(req.auth.collegeId);
      const now = new Date();

      const assignments = await tenantDb
        .selectFrom("user_role_assignments as ura")
        .innerJoin("roles as r", "r.id", "ura.role_id")
        .select(["r.code"])
        .where("ura.user_id", "=", req.auth.tenantUserId)
        .where("ura.status", "=", "active")
        .where("ura.revoked_at", "is", null)
        .where("ura.valid_from", "<=", now)
        .where((eb) =>
          eb.or([eb("ura.valid_until", "is", null), eb("ura.valid_until", ">", now)])
        )
        .where("r.status", "=", "active")
        .where("r.deleted_at", "is", null)
        .execute();

      const userRoles = new Set(assignments.map((a) => a.code));
      const hasRole = allowedRoleCodes.some((code) => userRoles.has(code));

      if (!hasRole) {
        return res.status(403).json({
          success: false,
          error: `Requires one of roles: ${allowedRoleCodes.join(", ")}`,
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}