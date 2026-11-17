import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import { prisma } from '../config/db';
import { forbidden, unauthorized } from '../utils/errors';
import { verifyAccessToken } from '../utils/crypto';

export interface AuthContext {
  userId: string;
  role: Role;
  collegeId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Verifies the HTTP-only access cookie, then re-checks the user's status in the DB so suspensions apply immediately. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.access_token;
    if (!token) throw unauthorized();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw unauthorized('Your session has expired');
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, collegeId: true, status: true, college: { select: { status: true } } },
    });
    if (!user) throw unauthorized();
    if (user.status === 'SUSPENDED') throw forbidden('This account is suspended');
    if (user.college?.status === 'SUSPENDED') throw forbidden('Your college workspace is suspended');
    req.auth = { userId: user.id, role: user.role, collegeId: user.collegeId };
    next();
  } catch (e) {
    next(e);
  }
}

/** RBAC guard: only the listed roles pass. */
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthorized());
    if (!roles.includes(req.auth.role)) return next(forbidden());
    next();
  };

/**
 * Tenant isolation helper. Every college-scoped query MUST build its `where` from this value
 * so users can never read or write another college's rows.
 */
export function tenantId(req: Request): string {
  if (!req.auth?.collegeId) throw forbidden('No college workspace is linked to this account');
  return req.auth.collegeId;
}
