import type { Request } from 'express';
import { prisma } from '../config/db';

export async function audit(
  req: Request,
  action: string,
  entity: string,
  entityId?: string,
  metadata?: Record<string, unknown>,
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: req.auth?.userId,
        collegeId: req.auth?.collegeId ?? undefined,
        action,
        entity,
        entityId,
        metadata: metadata as object | undefined,
        ip: req.ip,
      },
    });
  } catch (e) {
    console.error('audit log failed', e);
  }
}
