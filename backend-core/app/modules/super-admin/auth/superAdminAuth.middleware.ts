import {Request, Response, NextFunction } from "express";
import { verifyPlatformSession } from "./auth.service";
import { SUPER_ADMIN_ACCESS_COOKIE } from "../../../middleware/security.middleware";

export interface SuperAdminRequest extends Request {
    superAdmin ?: {
        identityId: string;
        sessionId: string;
        mfaVerified: boolean;
    }
}

export function requireSuperAdmin(requireMfa = true){
    return async(req: SuperAdminRequest, res: Response, next: NextFunction) => {
        try{
            const header = req.headers.authorization;
            const bearerToken = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
            const cookieToken = req.cookies?.[SUPER_ADMIN_ACCESS_COOKIE] as string | undefined;
            const token = bearerToken || cookieToken || null;
            if(!token){
                return res.status(401).json({
                    success: false,
                    error: "Missing Bearer Token"
                });
            }

            req.superAdmin = await verifyPlatformSession(token, requireMfa);
            next();
        }catch(err){
            return res.status(401).json({
                success: false,
                error: err instanceof Error ? err.message : "Unauthorized"
            });
        }
    }
}