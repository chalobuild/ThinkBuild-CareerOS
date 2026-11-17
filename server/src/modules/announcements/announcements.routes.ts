import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { notFound } from '../../utils/errors';
import { notifyMany } from '../../utils/notify';

export const announcementRouter = Router();
announcementRouter.use(authenticate);

announcementRouter.get('/', asyncHandler(async (req, res) => {
  const cid = req.auth!.collegeId;
  const announcements = await prisma.announcement.findMany({ where: { OR: [{ collegeId: null }, ...(cid ? [{ collegeId: cid }] : [])] }, orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }], take: 50 });
  res.json({ announcements });
}));

announcementRouter.post('/', requireRole('TPO'), validate({ body: z.object({ title: z.string().trim().min(3).max(150), body: z.string().trim().min(3).max(4000), pinned: z.boolean().default(false) }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const a = await prisma.announcement.create({ data: { ...req.body, collegeId: cid, authorId: req.auth!.userId } });
  const users = await prisma.user.findMany({ where: { collegeId: cid, role: { in: ['STUDENT', 'ALUMNI'] }, status: 'ACTIVE' }, select: { id: true } });
  await notifyMany(users.map((u) => u.id), a.title, undefined, '/announcements');
  await audit(req, 'announcement.create', 'Announcement', a.id);
  res.status(201).json({ announcement: a });
}));

announcementRouter.delete('/:id', requireRole('TPO'), asyncHandler(async (req, res) => {
  const r = await prisma.announcement.deleteMany({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!r.count) throw notFound();
  res.json({ ok: true });
}));

// ── Learning resources (college-scoped, TPO-managed) ──
export const resourceRouter = Router();
resourceRouter.use(authenticate);
resourceRouter.get('/', asyncHandler(async (req, res) => {
  const cid = req.auth!.collegeId;
  const resources = await prisma.resource.findMany({ where: { OR: [{ collegeId: null }, ...(cid ? [{ collegeId: cid }] : [])] }, orderBy: { createdAt: 'desc' } });
  res.json({ resources });
}));
resourceRouter.post('/', requireRole('TPO', 'SUPER_ADMIN'), validate({ body: z.object({ title: z.string().min(3), description: z.string().optional(), url: z.string().url(), category: z.string().min(2) }) }), asyncHandler(async (req, res) => {
  const r = await prisma.resource.create({ data: { ...req.body, authorId: req.auth!.userId, collegeId: req.auth!.role === 'TPO' ? tenantId(req) : null } });
  res.status(201).json({ resource: r });
}));
resourceRouter.delete('/:id', requireRole('TPO', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const where = req.auth!.role === 'TPO' ? { id: req.params.id, collegeId: tenantId(req) } : { id: req.params.id };
  const r = await prisma.resource.deleteMany({ where });
  if (!r.count) throw notFound();
  res.json({ ok: true });
}));
