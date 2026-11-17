import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { badRequest, forbidden, notFound } from '../../utils/errors';
import { checkEligibility } from '../../utils/eligibility';
import { notifyMany, notify } from '../../utils/notify';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';
import { canManage, recruiterCompanyId, studentVisibility, tpoVisibility } from './access';
import type { Prisma } from '@prisma/client';

export const opportunityRouter = Router();
opportunityRouter.use(authenticate);

const listQuery = pageQuery.extend({
  type: z.enum(['JOB', 'INTERNSHIP']).optional(),
  mode: z.enum(['ON_CAMPUS', 'OFF_CAMPUS']).optional(),
  status: z.enum(['DRAFT', 'PENDING_VERIFICATION', 'PUBLISHED', 'CLOSED', 'REJECTED']).optional(),
  eligibleOnly: z.enum(['true', 'false']).optional(),
});

const money = z.number().min(0).max(1000).nullable().optional();
const opportunityBody = z.object({
  type: z.enum(['JOB', 'INTERNSHIP']),
  mode: z.enum(['ON_CAMPUS', 'OFF_CAMPUS']),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20, 'Add a description of at least 20 characters').max(8000),
  companyName: z.string().trim().min(2).optional(),
  location: z.string().max(100).optional(),
  workMode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']).default('ONSITE'),
  ctcMinLpa: money,
  ctcMaxLpa: money,
  stipendMonthly: z.number().int().min(0).nullable().optional(),
  applyUrl: z.string().url().optional().or(z.literal('')),
  deadline: z.coerce.date().optional(),
  openings: z.number().int().min(1).optional(),
  skillsRequired: z.array(z.string().trim().min(1)).max(25).default([]),
  minCgpa: z.number().min(0).max(10).nullable().optional(),
  maxBacklogs: z.number().int().min(0).nullable().optional(),
  eligibleDepartmentIds: z.array(z.string()).default([]),
  eligibleGradYears: z.array(z.number().int()).default([]),
  targetCollegeIds: z.array(z.string()).default([]), // recruiters only
  publish: z.boolean().default(true),
});

// ── List (role-aware) ──
opportunityRouter.get('/', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { page, pageSize, q, type, mode, status, eligibleOnly } = vq(req, listQuery);
  const a = req.auth!;
  const and: Prisma.OpportunityWhereInput[] = [];
  if (type) and.push({ type });
  if (mode) and.push({ mode });
  if (q) and.push({ OR: [{ title: { contains: q, mode: 'insensitive' } }, { companyName: { contains: q, mode: 'insensitive' } }, { skillsRequired: { has: q } }] });

  let student: Awaited<ReturnType<typeof prisma.student.findUnique>> = null;
  if (a.role === 'STUDENT') {
    student = await prisma.student.findUniqueOrThrow({ where: { userId: a.userId } });
    and.push(studentVisibility(student.collegeId), { OR: [{ deadline: null }, { deadline: { gte: new Date() } }] });
  } else if (a.role === 'TPO') {
    and.push(tpoVisibility(tenantId(req)));
    if (status) and.push({ status });
  } else if (a.role === 'RECRUITER') {
    const cid = await recruiterCompanyId(a.userId);
    and.push({ companyId: cid ?? '__none__' });
    if (status) and.push({ status });
  } else if (a.role === 'ALUMNI') {
    and.push(studentVisibility(tenantId(req)));
  } else if (status) and.push({ status });

  const where: Prisma.OpportunityWhereInput = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.opportunity.findMany({
      where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' },
      include: {
        company: { select: { name: true, logoUrl: true } },
        _count: { select: { applications: true } },
        ...(a.role === 'TPO' && { targets: { where: { collegeId: a.collegeId! }, select: { approval: true } } }),
        ...(student && { applications: { where: { studentId: student.id }, select: { id: true, status: true } } }),
      },
    }),
    prisma.opportunity.count({ where }),
  ]);

  const data = rows.map((o) => {
    const elig = student
      ? checkEligibility(
          { minCgpa: o.minCgpa ? Number(o.minCgpa) : null, maxBacklogs: o.maxBacklogs, eligibleDepartmentIds: o.eligibleDepartmentIds, eligibleGradYears: o.eligibleGradYears },
          { cgpa: student.cgpa ? Number(student.cgpa) : null, backlogs: student.backlogs, departmentId: student.departmentId, graduationYear: student.graduationYear },
        )
      : undefined;
    return { ...o, eligibility: elig, myApplication: (o as { applications?: { id: string; status: string }[] }).applications?.[0] ?? null };
  });
  const filtered = eligibleOnly === 'true' ? data.filter((d) => d.eligibility?.eligible) : data;
  res.json({ data: filtered, meta: pageMeta(page, pageSize, total) });
}));

// ── Detail ──
opportunityRouter.get('/:id', asyncHandler(async (req, res) => {
  const a = req.auth!;
  const o = await prisma.opportunity.findUnique({
    where: { id: req.params.id },
    include: { company: { select: { name: true, website: true, description: true, industry: true } }, drive: true, targets: { include: { college: { select: { id: true, name: true } } } } },
  });
  if (!o) throw notFound('Opportunity not found');
  if (a.role === 'STUDENT' || a.role === 'ALUMNI') {
    const visible = await prisma.opportunity.count({ where: { id: o.id, ...studentVisibility(tenantId(req)) } });
    if (!visible) throw notFound('Opportunity not found');
  } else if (a.role !== 'SUPER_ADMIN') {
    const { ok } = await canManage(a, o.id);
    const tpoSeesTarget = a.role === 'TPO' && o.targets.some((t) => t.collegeId === a.collegeId);
    if (!ok && !tpoSeesTarget) throw notFound('Opportunity not found');
  }
  // TPOs only see their own college in the target list
  const targets = a.role === 'TPO' ? o.targets.filter((t) => t.collegeId === a.collegeId) : o.targets;
  res.json({ opportunity: { ...o, targets } });
}));

// ── Create (TPO or Recruiter) ──
opportunityRouter.post('/', requireRole('TPO', 'RECRUITER'), validate({ body: opportunityBody }), asyncHandler(async (req, res) => {
  const a = req.auth!;
  const b = req.body as z.infer<typeof opportunityBody>;
  if (b.ctcMinLpa != null && b.ctcMaxLpa != null && b.ctcMinLpa > b.ctcMaxLpa) throw badRequest('Minimum CTC cannot exceed maximum CTC');
  if (b.mode === 'OFF_CAMPUS' && !b.applyUrl) throw badRequest('Off-campus opportunities need an external application link');
  const status = b.publish ? 'PUBLISHED' : 'DRAFT';
  const common = {
    type: b.type, mode: b.mode, title: b.title, description: b.description, location: b.location, workMode: b.workMode,
    ctcMinLpa: b.ctcMinLpa, ctcMaxLpa: b.ctcMaxLpa, stipendMonthly: b.stipendMonthly, applyUrl: b.applyUrl || null,
    deadline: b.deadline, openings: b.openings, skillsRequired: b.skillsRequired, minCgpa: b.minCgpa, maxBacklogs: b.maxBacklogs,
    eligibleGradYears: b.eligibleGradYears, createdById: a.userId, status,
  } as const;

  if (a.role === 'TPO') {
    const cid = tenantId(req);
    const deps = await prisma.department.count({ where: { collegeId: cid, id: { in: b.eligibleDepartmentIds } } });
    if (deps !== b.eligibleDepartmentIds.length) throw badRequest('One or more departments do not belong to your college');
    const o = await prisma.opportunity.create({ data: { ...common, companyName: b.companyName ?? 'Company', collegeId: cid, eligibleDepartmentIds: b.eligibleDepartmentIds } });
    if (b.publish) {
      const students = await prisma.student.findMany({ where: { collegeId: cid, verification: 'VERIFIED' }, select: { userId: true } });
      await notifyMany(students.map((s) => s.userId), `New ${b.mode === 'ON_CAMPUS' ? 'on-campus' : 'off-campus'} opportunity: ${b.title}`, o.companyName, `/student/opportunities/${o.id}`);
    }
    await audit(req, 'opportunity.create', 'Opportunity', o.id);
    return res.status(201).json({ opportunity: o });
  }

  // Recruiter
  const company = await prisma.recruiterProfile.findUnique({ where: { userId: a.userId }, include: { company: true } });
  if (!company) throw forbidden('Complete your company profile first');
  if (b.mode === 'ON_CAMPUS' && b.targetCollegeIds.length === 0) throw badRequest('Choose at least one college for campus hiring');
  const colleges = await prisma.college.findMany({ where: { id: { in: b.targetCollegeIds }, status: 'VERIFIED' }, select: { id: true } });
  if (colleges.length !== b.targetCollegeIds.length) throw badRequest('One or more selected colleges are not available');
  const o = await prisma.opportunity.create({
    data: {
      ...common, companyId: company.companyId, companyName: company.company.name, collegeId: null, eligibleDepartmentIds: [],
      targets: { create: colleges.map((c) => ({ collegeId: c.id })) },
    },
  });
  const tpos = await prisma.user.findMany({ where: { role: 'TPO', collegeId: { in: colleges.map((c) => c.id) } }, select: { id: true } });
  await notifyMany(tpos.map((t) => t.id), 'A recruiter wants to hire from your campus', `${company.company.name}: ${b.title}`, '/tpo/opportunities');
  await audit(req, 'opportunity.create', 'Opportunity', o.id);
  res.status(201).json({ opportunity: o });
}));

// ── Update / close ──
opportunityRouter.patch('/:id', requireRole('TPO', 'RECRUITER'), validate({ body: opportunityBody.partial().omit({ targetCollegeIds: true, mode: true }) }), asyncHandler(async (req, res) => {
  const { ok, o } = await canManage(req.auth!, req.params.id);
  if (!o || !ok) throw notFound();
  const { publish, ...rest } = req.body;
  const data = { ...rest, ...(rest.applyUrl === '' && { applyUrl: null }), ...(publish !== undefined && { status: publish ? ('PUBLISHED' as const) : ('DRAFT' as const) }) };
  const updated = await prisma.opportunity.update({ where: { id: o.id }, data });
  await audit(req, 'opportunity.update', 'Opportunity', o.id);
  res.json({ opportunity: updated });
}));

opportunityRouter.post('/:id/close', requireRole('TPO', 'RECRUITER'), asyncHandler(async (req, res) => {
  const { ok, o } = await canManage(req.auth!, req.params.id);
  if (!o || !ok) throw notFound();
  await prisma.opportunity.update({ where: { id: o.id }, data: { status: 'CLOSED' } });
  await audit(req, 'opportunity.close', 'Opportunity', o.id);
  res.json({ ok: true });
}));

// ── Student-submitted off-campus links (verification workflow) ──
const submitBody = z.object({
  title: z.string().trim().min(3).max(120),
  companyName: z.string().trim().min(2),
  applyUrl: z.string().url('Enter the full link, including https://'),
  type: z.enum(['JOB', 'INTERNSHIP']).default('JOB'),
  description: z.string().trim().min(10).max(4000).default('Shared by a student.'),
  location: z.string().optional(),
  deadline: z.coerce.date().optional(),
});
opportunityRouter.post('/submit/off-campus', requireRole('STUDENT'), validate({ body: submitBody }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const o = await prisma.opportunity.create({
    data: { ...req.body, mode: 'OFF_CAMPUS', collegeId: s.collegeId, createdById: req.auth!.userId, submittedById: s.id, status: 'PENDING_VERIFICATION' },
  });
  const tpos = await prisma.user.findMany({ where: { collegeId: s.collegeId, role: 'TPO' }, select: { id: true } });
  await notifyMany(tpos.map((t) => t.id), 'Off-campus link needs verification', `${o.companyName}: ${o.title}`, '/tpo/off-campus');
  res.status(201).json({ opportunity: o });
}));

// ── TPO review actions ──
opportunityRouter.patch('/:id/verify', requireRole('TPO'), validate({ body: z.object({ approve: z.boolean(), note: z.string().optional() }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const o = await prisma.opportunity.findFirst({ where: { id: req.params.id, collegeId: cid, status: 'PENDING_VERIFICATION' } });
  if (!o) throw notFound('Nothing to verify');
  await prisma.opportunity.update({ where: { id: o.id }, data: { status: req.body.approve ? 'PUBLISHED' : 'REJECTED' } });
  const submitter = await prisma.user.findUnique({ where: { id: o.createdById } });
  if (submitter) await notify(submitter.id, req.body.approve ? 'Your shared opportunity is live' : 'Your shared opportunity was not approved', o.title, `/student/opportunities`);
  await audit(req, req.body.approve ? 'opportunity.verify' : 'opportunity.reject', 'Opportunity', o.id);
  res.json({ ok: true });
}));

opportunityRouter.patch('/:id/targets/respond', requireRole('TPO'), validate({ body: z.object({ approve: z.boolean() }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const t = await prisma.opportunityTarget.findUnique({ where: { opportunityId_collegeId: { opportunityId: req.params.id, collegeId: cid } }, include: { opportunity: true } });
  if (!t) throw notFound();
  await prisma.opportunityTarget.update({ where: { opportunityId_collegeId: { opportunityId: t.opportunityId, collegeId: cid } }, data: { approval: req.body.approve ? 'VERIFIED' : 'REJECTED' } });
  if (req.body.approve && t.opportunity.status === 'PUBLISHED') {
    const students = await prisma.student.findMany({ where: { collegeId: cid, verification: 'VERIFIED' }, select: { userId: true } });
    await notifyMany(students.map((s) => s.userId), `New on-campus opportunity: ${t.opportunity.title}`, t.opportunity.companyName, `/student/opportunities/${t.opportunityId}`);
  }
  await audit(req, req.body.approve ? 'opportunity.target_approve' : 'opportunity.target_reject', 'Opportunity', t.opportunityId);
  res.json({ ok: true });
}));
