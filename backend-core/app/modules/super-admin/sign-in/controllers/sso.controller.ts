import { Request, Response, NextFunction } from "express";
import { createOidcProvider, listSsoProviders, updateSsoPolicy } from "../service/sso.service";

export async function getSsoProviders(req: Request, res: Response, next: NextFunction) {
    try {
        const ssoProviders = await listSsoProviders();
        if (!ssoProviders || ssoProviders.length < 1) {
            return res.status(404).json({
                success: false,
                error: "No SSO Providers present",
            });
        }

        return res.status(200).json({
            success: true,
            ssoProviders,
        });
    } catch (err) {
        next(err);
    }
}

export async function createSsoProviderController(req: Request, res: Response, next: NextFunction) {
    try {
        const created = await createOidcProvider(req.body);
        return res.status(201).json({
            success: true,
            ...created,
        });
    } catch (err) {
        next(err);
    }
}

export async function updateSso(req: Request, res: Response, next: NextFunction) {
    try {
        const payload = req.body;
        const policyId: string = req.params.policyId as string;
        if (!policyId || !payload) {
            return res.status(422).json({ success: false, error: "Invalid Input provided" });
        }

        const updatedPolicy = await updateSsoPolicy(policyId, payload);
        return res.status(200).json({
            success: true,
            policy: updatedPolicy,
        });
    } catch (err) {
        next(err);
    }
}
