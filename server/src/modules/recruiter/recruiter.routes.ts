import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { forbidden } from '../../utils/errors';
import { notify } from '../../utils/notify';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';
import { sendEmail } from '../../services/mail';
import { recruiterCompanyId } from '../opportunities/access';

export const recruiterRouter = Router();
recruiterRouter.use(authenticate, requireRole('RECRUITER'));

// Pending recruiters can sign in and finish their profile, but cannot post or search until approved.
async function requireActive(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { status: true } });
  if (u.status !== 'ACTIVE') throw forbidden('Your recruiter account is awaiting approval from the CareerOS team');
}

recruiterRouter.get('/company', asyncHandler(async (req, res) => {
  const p = await prisma.recruiterProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId }, include: { company: true } });
  res.json({ company: p.company, profile: { designation: p.designation, phone: p.phone } });
}));

recruiterRouter.patch('/company', validate({ body: z.object({
  name: z.string().min(2).optional(), website: z.string().url().optional().or(z.literal('')), industry: z.string().optional(), size: z.string().optional(), description: z.string().max(2000).optional(),
  designation: z.string().optional(), phone: z.string().optional(),
}) }), asyncHandler(async (req, res) => {
  const { designation, phone, ...company } = req.body;
  const p = await prisma.recruiterProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  await prisma.$transaction([
    prisma.company.update({ where: { id: p.companyId }, data: { ...company, website: company.website === '' ? null : company.website } }),
    prisma.recruiterProfile.update({ where: { id: p.id }, data: { designation, phone } }),
  ]);
  res.json({ ok: true });
}));

recruiterRouter.get('/colleges', asyncHandler(async (_req, res) => {
  res.json({ colleges: await prisma.college.findMany({ where: { status: 'VERIFIED' }, select: { id: true, name: true, city: true, state: true }, orderBy: { name: 'asc' } }) });
}));

recruiterRouter.get('/dashboard', asyncHandler(async (req, res) => {
  const cid = await recruiterCompanyId(req.auth!.userId);
  const base = { opportunity: { companyId: cid ?? '__none__' } };
  const [openings, applications, byStatus, recent, pendingTargets] = await Promise.all([
    prisma.opportunity.count({ where: { companyId: cid ?? '__none__', status: 'PUBLISHED' } }),
    prisma.application.count({ where: base }),
    prisma.application.groupBy({ by: ['status'], where: base, _count: true }),
    prisma.application.findMany({ where: base, orderBy: { appliedAt: 'desc' }, take: 6, include: { opportunity: { select: { id: true, title: true } }, student: { select: { user: { select: { name: true } }, college: { select: { name: true } } } } } }),
    prisma.opportunityTarget.count({ where: { approval: 'PENDING', opportunity: { companyId: cid ?? '__none__' } } }),
  ]);
  res.json({ openings, applications, byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })), recent, awaitingCollegeApproval: pendingTargets });
}));

// Candidate discovery is limited to colleges that approved at least one of this company's postings.
const candQuery = pageQuery.extend({ skill: z.string().optional(), minCgpa: z.coerce.number().optional(), graduationYear: z.coerce.number().optional(), collegeId: z.string().optional() });
recruiterRouter.get('/candidates', validate({ query: candQuery }), asyncHandler(async (req, res) => {
  await requireActive(req.auth!.userId);
  const cid = await recruiterCompanyId(req.auth!.userId);
  const approved = await prisma.opportunityTarget.findMany({ where: { approval: 'VERIFIED', opportunity: { companyId: cid ?? '__none__' } }, select: { collegeId: true }, distinct: ['collegeId'] });
  const collegeIds = approved.map((a) => a.collegeId);
  const { page, pageSize, q, skill, minCgpa, graduationYear, collegeId } = vq(req, candQuery);
  const where: Prisma.StudentWhereInput = {
    collegeId: collegeId && collegeIds.includes(collegeId) ? collegeId : { in: collegeIds },
    verification: 'VERIFIED', placementStatus: 'UNPLACED',
    ...(minCgpa != null && { cgpa: { gte: minCgpa } }), ...(graduationYear && { graduationYear }),
    ...(skill && { skills: { some: { skill: { name: { contains: skill, mode: 'insensitive' } } } } }),
    ...(q && { user: { name: { contains: q, mode: 'insensitive' } } }),
  };
  const [rows, total] = await Promise.all([
    // Contact details (email/phone) are deliberately excluded; use /messages to reach out.
    prisma.student.findMany({ where, ...paginate(page, pageSize), orderBy: { cgpa: 'desc' }, select: { id: true, cgpa: true, graduationYear: true, githubUrl: true, linkedinUrl: true, department: { select: { name: true } }, college: { select: { name: true } }, user: { select: { name: true } }, skills: { include: { skill: true }, take: 10 } } }),
    prisma.student.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

recruiterRouter.post('/messages', validate({ body: z.object({ studentId: z.string(), subject: z.string().trim().min(3).max(120), body: z.string().trim().min(10).max(2000) }) }), asyncHandler(async (req, res) => {
  await requireActive(req.auth!.userId);
  const cid = await recruiterCompanyId(req.auth!.userId);
  const student = await prisma.student.findFirst({
    where: { id: req.body.studentId, OR: [{ applications: { some: { opportunity: { companyId: cid ?? '__none__' } } } }, { college: { targets: { some: { approval: 'VERIFIED', opportunity: { companyId: cid ?? '__none__' } } } } }] },
    include: { user: true },
  });
  if (!student) throw forbidden('You can only message candidates from colleges you work with');
  const company = await prisma.company.findUniqueOrThrow({ where: { id: cid! } });
  await notify(student.userId, `Message from ${company.name}: ${req.body.subject}`, req.body.body, '/student/applications');
  void sendEmail(student.user.email, `${company.name}: ${req.body.subject}`, `<p>${req.body.body.replace(/</g, '&lt;')}</p><p>Sent via CareerOS by ${company.name}.</p>`);
  await audit(req, 'recruiter.message', 'Student', student.id);
  res.json({ ok: true });
}));
