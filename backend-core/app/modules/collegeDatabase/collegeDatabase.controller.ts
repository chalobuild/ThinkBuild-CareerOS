import {Request, Response, NextFunction} from "express";
import { platformDb } from "../../config/database";
import { createPlatformServices } from "../../database/platform/platform.services";
import { createProvisionCollegeDbService, NoAvailableClusterError, ProvisionConflictError } from "./provisionCollegeDb.service";
import { ZodError } from "zod";

const services = createPlatformServices(platformDb);
const onboardingService = createProvisionCollegeDbService(platformDb);

export async function onboardCollegeHandler(req: Request, res: Response, next: NextFunction){
    try{
        const result = await onboardingService.onboardCollege({
            ...req.body,
            requested_by: (req as any).user?.identityId,
        });
        return res.status(202).json({
            result
        });
    }catch(err){
        if(err instanceof ZodError){
            return res.status(400).json({
                error: "Validation failed",
                details: err.issues
            });
        }
        if(err instanceof ProvisionConflictError){
            return res.status(409).json({
                error: err.message
            });
        }
        if(err instanceof NoAvailableClusterError){
            return res.status(503).json({
                error: err.message
            })
        }
        next(err);
    }
}


export async function getCollegeDatabaseHandler(req: Request, res: Response, next: NextFunction){
    try{
        const dbs = await services.collegeDatabases.list({
            college_id: String(req.params.collegeId)
        });
        return res.json({ data: dbs });
    }catch(err){
        next(err);
    }
};

export async function getProvisioningJobHandler(req: Request, res: Response, next: NextFunction){
    try{
        const job = await services.tenantProvisioningJobs.getById(String(req.params.jobId));
        return res.json({data: job});
    }catch(err){
        next(err);
    }
}