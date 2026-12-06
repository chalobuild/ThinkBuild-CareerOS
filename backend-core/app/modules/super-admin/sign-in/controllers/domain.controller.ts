// NOTE: STRICTLY pass the response object of domain as `domain` and do not modify it would damage the maintainability of UI and backend both

import {Request, Response, NextFunction} from "express";
import { addCollegeDomain, addDomainSchema, listCollegeDomains, revokeCollegeDomain, verifyCollegeDomain } from "../service/domains.service";

export async function listCollegeDomainController(req: Request, res: Response, next: NextFunction){
    try{
        const collegeDomains = await listCollegeDomains();
        if(collegeDomains.length < 1) return res.status(404).json({
            success: false,
            error: "College Domains not found"
        });

        return res.status(200).json({
            success: true,
            domains: collegeDomains
        });
    }catch(err){
        next(err);
    }
};

export async function addCollegeDomainController(req: Request, res: Response, next: NextFunction){
    try{
        const payload = req.body;
        const parsedObject = addDomainSchema.parse(payload);
        const collegeDomain = await addCollegeDomain(parsedObject);
        if(!collegeDomain) return res.status(400).json({
            success: false,
            error: "Failed to add domain"
        });

        return res.status(200).json({
            success: true,
            domain: collegeDomain
        });
    }catch(err){
        next(err);
    }
};

export async function verifyCollegeDomainController(req: Request, res: Response, next: NextFunction){
    try{
        const domainId = req.params.domainId as string;
        const verifiedDomain = await verifyCollegeDomain(domainId);
        if(!verifiedDomain) return res.status(500).json({
            success: false,
            error: "Failed to verify domain"
        });

        return res.status(200).json({
            success: true,
            domain: verifiedDomain
        });
    }catch(err){
        next(err);
    }
}

export async function revokeCollegeDomainController(req: Request, res: Response, next: NextFunction){
    try{
        const domainId = req.params.domainId as string;
        if(!domainId) return res.status(422).json({
            success: false,
            error: "Please provide domainId"
        });

        const revokedDomain = await revokeCollegeDomain(domainId);
        if(!revokedDomain) return res.status(500).json({
            success: false,
            error: "Failed to revoke domain"
        });

        return res.status(200).json({
            success: true,
            domain: revokedDomain
        });
    }catch(err){
        next(err);
    }
}
