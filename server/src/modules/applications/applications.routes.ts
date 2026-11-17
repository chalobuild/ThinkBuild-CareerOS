import { Router } from 'express';
import { z } from 'zod';
import type { ApplicationStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors';
import { checkEligibility } from '../../utils/eligibility';
import { notify } from '../../utils/notify';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';
import { emailTemplates, sendEmail } from '../../services/mail';
import { cache } from '../../services/cache';
import { canManage, studentVisibility } from '../opportunities/access';

export const applicationRouter = Router();
applicationRouter.use(authenticate);

const STATUSES = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'SELECTED', 'REJECTED', 'WITHDRAWN'] as const;

// ── Student: apply ──
applicationRouter.post('/opportunities/:id/apply', requireRole('STUDENT'), validate({ body: z.object({ resumeId: z.string().optional(), coverNote: z.string().max(1500).optional() }) }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const o = await prisma.opportunity.findFirst({ where: { id: req.params.id, ...studentVisibility(s.collegeId) } });
  if (!o) throw notFound('This opportunity is not available to you');
  if (o.deadline && o.deadline < new Date()) throw badRequest('The deadline for this opportunity has passed');
  if (o.mode === 'ON_CAMPUS') {
    if (s.verification !== 'VERIFIED') throw forbidden('Your TPO needs to verify your profile before you can apply to on-campus drives');
    if (s.placementStatus === 'PLACED' && !(await prisma.college.findUnique({ where: { id: s.collegeId }, select: { config: true } }).then((c) => (c?.config as { allowPlacedToApply?: boolean })?.allowPlacedToApply))) {
      throw forbidden('You are already placed. Your TPO has restricted additional on-campus applications.');
    }
    const elig = checkEligibility(
      { minCgpa: o.minCgpa ? Number(o.minCgpa) : null, maxBacklogs: o.maxBacklogs, eligibleDepartmentIds: o.eligibleDepartmentIds, eligibleGradYears: o.eligibleGradYears },
      { cgpa: s.cgpa ? Number(s.cgpa) : null, backlogs: s.backlogs, departmentId: s.departmentId, graduationYear: s.graduationYear },
    );
    if (!elig.eligible) throw forbidden(`You do not meet the eligibility criteria: ${elig.reasons.join('; ')}`);
  }
  if (req.body.resumeId && !(await prisma.resume.findFirst({ where: { id: req.body.resumeId, studentId: s.id } }))) throw badRequest('Choose one of your own resumes');
  const resumeId = req.body.resumeId ?? (await prisma.resume.findFirst({ where: { studentId: s.id, isPrimary: true }, select: { id: true } }))?.id;
  if (o.mode === 'ON_CAMPUS' && !resumeId) throw badRequest('Upload a resume before applying');
  if (await prisma.application.findUnique({ where: { opportunityId_studentId: { opportunityId: o.id, studentId: s.id } } })) throw conflict('You have already applied to this opportunity');
  const application = await prisma.application.create({ data: { opportunityId: o.id, studentId: s.id, collegeId: s.collegeId, resumeId, coverNote: req.body.coverNote } });

  // Notify whoever owns the opportunity.
  const owners = o.mode === 'ON_CAMPUS' || o.collegeId
    ? await prisma.user.findMany({ where: { role: 'TPO', collegeId: s.collegeId }, select: { id: true } })
    : [];
  if (o.companyId) {
    const rec = await prisma.recruiterProfile.findMany({ where: { companyId: o.companyId }, select: { userId: true } });
    owners.push(...rec.map((r) => ({ id: r.userId })));
  }
  await Promise.all(owners.map((u) => notify(u.id, 'New application', o.title, '/tpo/opportunities')));
  res.status(201).json({ application, externalUrl: o.applyUrl });
}));

// ── Student: my applications ──
applicationRouter.get('/applications/mine', requireRole('STUDENT'), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const applications = await prisma.application.findMany({
    where: { studentId: s.id }, orderBy: { updatedAt: 'desc' },
    include: { opportunity: { select: { id: true, title: true, companyName: true, mode: true, type: true, applyUrl: true } }, interviews: { orderBy: { scheduledAt: 'asc' } } },
  });
  res.json({ applications });
}));

applicationRouter.post('/applications/:id/withdraw', requireRole('STUDENT'), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const a = await prisma.application.findFirst({ where: { id: req.params.id, studentId: s.id } });
  if (!a) throw notFound();
  if (['SELECTED', 'REJECTED', 'WITHDRAWN'].includes(a.status)) throw badRequest('This application can no longer be withdrawn');
  await prisma.application.update({ where: { id: a.id }, data: { status: 'WITHDRAWN' } });
  res.json({ ok: true });
}));

// Off-campus: students self-report progress and outcomes for applications tracked outside CareerOS.
applicationRouter.patch('/applications/:id/self-report', requireRole('STUDENT'), validate({ body: z.object({ status: z.enum(['APPLIED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'SELECTED', 'REJECTED']), offerLpa: z.number().min(0).max(1000).optional(), statusNote: z.string().max(300).optional() }) }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const a = await prisma.application.findFirst({ where: { id: req.params.id, studentId: s.id }, include: { opportunity: true } });
  if (!a) throw notFound();
  if (a.opportunity.mode !== 'OFF_CAMPUS') throw forbidden('On-campus statuses are updated by your TPO or the recruiter');
  await prisma.application.update({ where: { id: a.id }, data: { status: req.body.status, offerLpa: req.body.offerLpa, statusNote: req.body.statusNote } });
  if (req.body.status === 'SELECTED') {
    const tpos = await prisma.user.findMany({ where: { collegeId: s.collegeId, role: 'TPO' }, select: { id: true } });
    await Promise.all(tpos.map((t) => notify(t.id, 'Off-campus placement reported', `${a.opportunity.companyName} · ${a.opportunity.title}. Confirm to update placement records.`, '/tpo/off-campus')));
  }
  res.json({ ok: true });
}));

// ── TPO / Recruiter: review applicants ──
const reviewQuery = pageQuery.extend({
  status: z.enum(STATUSES).optional(),
  minCgpa: z.coerce.number().optional(),
  skill: z.string().optional(),
  departmentId: z.string().optional(),
});
applicationRouter.get('/opportunities/:id/applications', requireRole('TPO', 'RECRUITER', 'SUPER_ADMIN'), validate({ query: reviewQuery }), asyncHandler(async (req, res) => {
  const { ok, o } = await canManage(req.auth!, req.params.id);
  if (!o || !ok) throw notFound();
  const { page, pageSize, q, status, minCgpa, skill, departmentId } = vq(req, reviewQuery);
  const studentWhere: Prisma.StudentWhereInput = {
    ...(minCgpa != null && { cgpa: { gte: minCgpa } }),
    ...(departmentId && { departmentId }),
    ...(skill && { skills: { some: { skill: { name: { contains: skill, mode: 'insensitive' } } } } }),
    ...(q && { OR: [{ user: { name: { contains: q, mode: 'insensitive' } } }, { enrollmentNo: { contains: q, mode: 'insensitive' } }] }),
  };
  const where: Prisma.ApplicationWhereInput = {
    opportunityId: o.id,
    ...(req.auth!.role === 'TPO' && { collegeId: req.auth!.collegeId! }), // tenant isolation: a TPO only sees their students
    ...(status && { status }),
    student: studentWhere,
  };
  const [rows, total] = await Promise.all([
    prisma.application.findMany({
      where, ...paginate(page, pageSize), orderBy: { appliedAt: 'desc' },
      include: {
        student: { select: { id: true, enrollmentNo: true, cgpa: true, backlogs: true, graduationYear: true, department: { select: { name: true } }, user: { select: { name: true, email: true } }, college: { select: { name: true } }, skills: { include: { skill: true }, take: 8 } } },
        resume: { select: { id: true, fileName: true } },
        interviews: true,
      },
    }),
    prisma.application.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

const TERMINAL_POSITIVE: ApplicationStatus[] = ['OFFERED', 'SELECTED'];

async function applyStatus(reqUser: NonNullable<Express.Request['auth']>, id: string, status: ApplicationStatus, extra: { offerLpa?: number; statusNote?: string }) {
  const a = await prisma.application.findUnique({ where: { id }, include: { opportunity: true, student: { include: { user: true } } } });
  if (!a) throw notFound();
  const { ok } = await canManage(reqUser, a.opportunityId);
  if (!ok || (reqUser.role === 'TPO' && a.collegeId !== reqUser.collegeId)) throw forbidden();
  if (['WITHDRAWN'].includes(a.status)) throw badRequest('The student withdrew this application');
  await prisma.application.update({ where: { id }, data: { status, statusNote: extra.statusNote, ...(extra.offerLpa != null && { offerLpa: extra.offerLpa }) } });
  if (status === 'SELECTED') {
    await prisma.student.update({
      where: { id: a.studentId },
      data: { placementStatus: 'PLACED', placedCompany: a.opportunity.companyName, placedPackageLpa: extra.offerLpa ?? a.offerLpa ?? a.opportunity.ctcMaxLpa ?? undefined },
    });
  }
  await cache.del(`analytics:tpo:${a.collegeId}`);
  await notify(a.student.userId, `Application update: ${a.opportunity.title}`, `Status is now ${status.replace(/_/g, ' ').toLowerCase()}`, '/student/applications');
  const mail = emailTemplates.applicationStatus(a.student.user.name, a.opportunity.title, status);
  void sendEmail(a.student.user.email, mail.subject, mail.html);
  return a;
}

applicationRouter.patch('/applications/:id/status', requireRole('TPO', 'RECRUITER'), validate({ body: z.object({ status: z.enum(STATUSES).exclude(['APPLIED', 'WITHDRAWN']), offerLpa: z.number().min(0).max(1000).optional(), statusNote: z.string().max(300).optional() }) }), asyncHandler(async (req, res) => {
  if (TERMINAL_POSITIVE.includes(req.body.status) && req.body.status === 'SELECTED' && req.body.offerLpa == null) {
    // package is optional but strongly encouraged for analytics; allow fallback to the posting's max CTC
  }
  const a = await applyStatus(req.auth!, req.params.id, req.body.status, req.body);
  await audit(req, 'application.status_change', 'Application', a.id, { from: a.status, to: req.body.status });
  res.json({ ok: true });
}));

applicationRouter.post('/applications/bulk-status', requireRole('TPO', 'RECRUITER'), validate({ body: z.object({ ids: z.array(z.string()).min(1).max(200), status: z.enum(['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED']) }) }), asyncHandler(async (req, res) => {
  let updated = 0;
  for (const id of req.body.ids) {
    try { await applyStatus(req.auth!, id, req.body.status, {}); updated++; } catch { /* skip rows the user cannot manage */ }
  }
  await audit(req, 'application.bulk_status', 'Application', undefined, { count: updated, status: req.body.status });
  res.json({ updated });
}));

applicationRouter.post('/applications/:id/interviews', requireRole('TPO', 'RECRUITER'), validate({ body: z.object({ round: z.string().min(2), scheduledAt: z.coerce.date().refine((d) => d > new Date(), 'Pick a future time'), mode: z.enum(['ONLINE', 'OFFLINE']).default('ONLINE'), link: z.string().url().optional().or(z.literal('')), notes: z.string().max(500).optional() }) }), asyncHandler(async (req, res) => {
  const a = await prisma.application.findUnique({ where: { id: req.params.id }, include: { opportunity: true, student: true } });
  if (!a) throw notFound();
  const { ok } = await canManage(req.auth!, a.opportunityId);
  if (!ok || (req.auth!.role === 'TPO' && a.collegeId !== req.auth!.collegeId)) throw forbidden();
  const interview = await prisma.interview.create({ data: { ...req.body, link: req.body.link || null, applicationId: a.id } });
  await prisma.application.update({ where: { id: a.id }, data: { status: 'INTERVIEW_SCHEDULED' } });
  await notify(a.student.userId, `Interview scheduled: ${a.opportunity.title}`, `${req.body.round} on ${new Date(req.body.scheduledAt).toLocaleString('en-IN')}`, '/student/applications');
  await audit(req, 'interview.schedule', 'Application', a.id);
  res.status(201).json({ interview });
}));

// tenantId is imported for parity with other modules where college-scoped queries are required.
void tenantId;
