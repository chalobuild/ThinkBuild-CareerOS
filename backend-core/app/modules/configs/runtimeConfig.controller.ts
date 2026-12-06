import { Request, Response, NextFunction } from "express";
import getAllConfigs from "./runtimeConfig.service";

export function getRuntimeConfigs(req: Request, res: Response, next: NextFunction){
    try{
        return res.status(200).json(getAllConfigs());
    }catch(err){
        next(err);
    }
};