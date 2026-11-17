import { Router } from 'express';
import { prisma } from '../../config/db';
import { cache } from '../../services/cache';
import { asyncHandler } from '../../utils/asyncHandler';

export const publicRouter = Router();

// Used by the student/alumni sign-up forms. Only exposes non-sensitive fields of verified colleges.
publicRouter.get(
  '/colleges',
  asyncHandler(async (_req, res) => {
    const colleges = await cache.wrap('public:colleges', 60, () => prisma.college.findMany({
      where: { status: 'VERIFIED' },
      select: { id: true, name: true, code: true, city: true, departments: { select: { id: true, name: true }, orderBy: { name: 'asc' } } },
      orderBy: { name: 'asc' },
    }));
    res.json({ colleges });
  }),
);
