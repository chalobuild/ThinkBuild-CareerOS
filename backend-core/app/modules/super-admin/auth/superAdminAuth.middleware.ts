import {Request, Response, NextFunction } from "express";
import { verifyPlatformSession } from "./auth.service";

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
            const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
            if(!token){
                return res.status(401).json({
                    success: false,
                    error: "Missing Beader Token"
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