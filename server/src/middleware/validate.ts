import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';

type Parts = { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny };

export const validate = (schemas: Parts) => (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) (req as Request & { validQuery: unknown }).validQuery = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params) as Request['params'];
    next();
  } catch (e) {
    next(e);
  }
};

/** Typed accessor for the validated query string. */
export const vq = <S extends ZodTypeAny>(req: Request, _schema: S) =>
  (req as Request & { validQuery: z.infer<S> }).validQuery;
