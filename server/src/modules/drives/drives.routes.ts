import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { notFound } from '../../utils/errors';
import { notifyMany } from '../../utils/notify';

export const driveRouter = Router();
driveRouter.use(authenticate);

driveRouter.get('/', requireRole('TPO', 'STUDENT'), asyncHandler(async (req, res) => {
  const drives = await prisma.placementDrive.findMany({ where: { collegeId: tenantId(req) }, orderBy: { scheduledAt: 'asc' }, include: { opportunity: { select: { id: true, title: true } } } });
  res.json({ drives });
}));

const driveBody = z.object({
  title: z.string().trim().min(3), companyName: z.string().trim().min(2), venue: z.string().optional(),
  scheduledAt: z.coerce.date(), rounds: z.array(z.string().min(1)).default([]), opportunityId: z.string().optional(), notes: z.string().max(1000).optional(),
});

driveRouter.post('/', requireRole('TPO'), validate({ body: driveBody }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  if (req.body.opportunityId && !(await prisma.opportunity.findFirst({ where: { id: req.body.opportunityId, OR: [{ collegeId: cid }, { targets: { some: { collegeId: cid, approval: 'VERIFIED' } } }] } }))) throw notFound('Opportunity not found for your college');
  const drive = await prisma.placementDrive.create({ data: { ...req.body, collegeId: cid } });
  const students = await prisma.student.findMany({ where: { collegeId: cid, verification: 'VERIFIED' }, select: { userId: true } });
  await notifyMany(students.map((s) => s.userId), `Placement drive: ${drive.companyName}`, `${drive.title} on ${drive.scheduledAt.toLocaleDateString('en-IN')}`, '/student/drives');
  await audit(req, 'drive.create', 'PlacementDrive', drive.id);
  res.status(201).json({ drive });
}));

driveRouter.patch('/:id', requireRole('TPO'), validate({ body: driveBody.partial().extend({ status: z.enum(['SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED']).optional() }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const d = await prisma.placementDrive.findFirst({ where: { id: req.params.id, collegeId: cid } });
  if (!d) throw notFound();
  const drive = await prisma.placementDrive.update({ where: { id: d.id }, data: req.body });
  await audit(req, 'drive.update', 'PlacementDrive', d.id);
  res.json({ drive });
}));

driveRouter.delete('/:id', requireRole('TPO'), asyncHandler(async (req, res) => {
  const r = await prisma.placementDrive.deleteMany({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!r.count) throw notFound();
  await audit(req, 'drive.delete', 'PlacementDrive', req.params.id);
  res.json({ ok: true });
}));
