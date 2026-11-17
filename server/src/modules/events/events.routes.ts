import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { forbidden, notFound } from '../../utils/errors';
import { notifyMany } from '../../utils/notify';

export const eventRouter = Router();
eventRouter.use(authenticate, requireRole('STUDENT', 'ALUMNI', 'TPO'));

eventRouter.get('/', asyncHandler(async (req, res) => {
  const events = await prisma.event.findMany({
    where: { collegeId: tenantId(req), startsAt: { gte: new Date(Date.now() - 86_400_000) } },
    orderBy: { startsAt: 'asc' },
    include: { _count: { select: { rsvps: true } }, rsvps: { where: { userId: req.auth!.userId }, select: { userId: true } } },
  });
  res.json({ events: events.map(({ rsvps, ...e }) => ({ ...e, going: rsvps.length > 0 })) });
}));

eventRouter.post('/', requireRole('TPO', 'ALUMNI'), validate({ body: z.object({
  title: z.string().trim().min(3).max(150), description: z.string().trim().min(10).max(3000),
  startsAt: z.coerce.date().refine((d) => d > new Date(), 'Pick a future date'), venue: z.string().max(150).optional(), link: z.string().url().optional().or(z.literal('')),
}) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  if (req.auth!.role === 'ALUMNI') {
    const p = await prisma.alumniProfile.findUnique({ where: { userId: req.auth!.userId } });
    if (p?.verification !== 'VERIFIED') throw forbidden('Your alumni profile must be verified before you can host events');
  }
  const event = await prisma.event.create({ data: { ...req.body, link: req.body.link || null, collegeId: cid, authorId: req.auth!.userId } });
  const users = await prisma.user.findMany({ where: { collegeId: cid, role: { in: ['STUDENT', 'ALUMNI'] }, status: 'ACTIVE', id: { not: req.auth!.userId } }, select: { id: true } });
  await notifyMany(users.map((u) => u.id), `New event: ${event.title}`, event.venue ?? undefined, '/events');
  res.status(201).json({ event });
}));

eventRouter.post('/:id/rsvp', asyncHandler(async (req, res) => {
  const e = await prisma.event.findFirst({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!e) throw notFound();
  const key = { eventId_userId: { eventId: e.id, userId: req.auth!.userId } };
  if (await prisma.eventRsvp.findUnique({ where: key })) { await prisma.eventRsvp.delete({ where: key }); return res.json({ going: false }); }
  await prisma.eventRsvp.create({ data: { eventId: e.id, userId: req.auth!.userId } });
  res.json({ going: true });
}));

eventRouter.delete('/:id', asyncHandler(async (req, res) => {
  const e = await prisma.event.findFirst({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!e) throw notFound();
  if (e.authorId !== req.auth!.userId && req.auth!.role !== 'TPO') throw forbidden();
  await prisma.event.delete({ where: { id: e.id } });
  res.json({ ok: true });
}));
