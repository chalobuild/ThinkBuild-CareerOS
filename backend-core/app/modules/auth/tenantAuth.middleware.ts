import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../../config/config";
import { platformDb } from "../../config/database";
import { TENANT_ACCESS_COOKIE } from "../../middleware/security.middleware";

export interface TenantAuthRequest extends Request {
    auth?: {
        identityId: string;
        sessionId: string;
        collegeId: string;
        tenantUserId: string;
        authMethod: string;
    };
}

export async function requireTenantAuth(req: TenantAuthRequest, res: Response, next: NextFunction){
    try{
        const header = req.headers.authorization;
        const bearerToken = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
        const cookieToken = req.cookies?.[TENANT_ACCESS_COOKIE] as string | undefined;
        const token = bearerToken || cookieToken || null;
        if(!token){
            return res.status(401).json({
                success: false,
                error: "Authentication required"
            });
        }

        const claims = jwt.verify(token, config.JWT_SECRET, {
            algorithms: ["HS256"],
        }) as {
            sub: string;
            sid: string;
            cid: string;
            ctx: string;
            amr?: string;
            tid: string;
        }

        if(claims.ctx !== 'tenant'){
            return res.status(403).json({
                success: false, error: "Invalid token context"
            });
        }

        const session = await platformDb
        .selectFrom('auth_sessions')
        .select(['id', 'status', 'revoked_at', 'expires_at', 'authentication_method'])
        .where('id', '=', claims.sid)
        .where('identity_id', '=', claims.sub)
        .executeTakeFirst();


        if(!session || session.status !== 'active' || session.revoked_at !== null || session.expires_at < new Date()){
            return res.status(401).json({
                success: false,
                error: "Session expired or revoked"
            });
        }

        req.auth = {
            identityId: claims.sub,
            sessionId: claims.sid,
            collegeId: claims.cid,
            tenantUserId: claims.tid,
            authMethod: session.authentication_method
        };
        next();
    }catch(err){
        return res.status(401).json({
            success: false,
            error: err instanceof Error ? err.message : "Unauthorized"
        });
    }
}