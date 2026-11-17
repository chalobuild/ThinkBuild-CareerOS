import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors';
import { notify } from '../../utils/notify';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';

export const alumniRouter = Router();
alumniRouter.use(authenticate);

// ── Own profile ──
alumniRouter.get('/me', requireRole('ALUMNI'), asyncHandler(async (req, res) => {
  const profile = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId }, include: { user: { select: { name: true, email: true, status: true } } } });
  const [pending, accepted, referrals] = await Promise.all([
    prisma.mentorshipRequest.count({ where: { alumniId: profile.id, status: 'PENDING' } }),
    prisma.mentorshipRequest.count({ where: { alumniId: profile.id, status: 'ACCEPTED' } }),
    prisma.referral.count({ where: { alumniId: profile.id, status: 'OPEN' } }),
  ]);
  res.json({ profile, stats: { pendingRequests: pending, activeMentees: accepted, openReferrals: referrals } });
}));

alumniRouter.patch('/me', requireRole('ALUMNI'), validate({ body: z.object({
  currentCompany: z.string().max(100).optional(), designation: z.string().max(100).optional(), experienceYears: z.number().int().min(0).max(60).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(30).optional(), bio: z.string().max(800).optional(), linkedinUrl: z.string().url().optional().or(z.literal('')), openToMentoring: z.boolean().optional(),
}) }), asyncHandler(async (req, res) => {
  const profile = await prisma.alumniProfile.update({ where: { userId: req.auth!.userId }, data: { ...req.body, linkedinUrl: req.body.linkedinUrl || undefined } });
  res.json({ profile });
}));

// ── Directory & mentors (same college, verified only) ──
const dirQuery = pageQuery.extend({ mentorsOnly: z.enum(['true', 'false']).optional(), skill: z.string().optional() });
alumniRouter.get('/directory', requireRole('STUDENT', 'ALUMNI', 'TPO'), validate({ query: dirQuery }), asyncHandler(async (req, res) => {
  const { page, pageSize, q, mentorsOnly, skill } = vq(req, dirQuery);
  const where: Prisma.AlumniProfileWhereInput = {
    collegeId: tenantId(req), verification: 'VERIFIED',
    ...(mentorsOnly === 'true' && { openToMentoring: true }), ...(skill && { skills: { has: skill } }),
    ...(q && { OR: [{ user: { name: { contains: q, mode: 'insensitive' } } }, { currentCompany: { contains: q, mode: 'insensitive' } }, { designation: { contains: q, mode: 'insensitive' } }] }),
  };
  const [rows, total] = await Promise.all([
    prisma.alumniProfile.findMany({ where, ...paginate(page, pageSize), orderBy: { graduationYear: 'desc' }, select: { id: true, graduationYear: true, department: true, currentCompany: true, designation: true, experienceYears: true, skills: true, bio: true, linkedinUrl: true, openToMentoring: true, user: { select: { name: true } } } }),
    prisma.alumniProfile.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

// ── Mentorship ──
alumniRouter.post('/mentorship', requireRole('STUDENT'), validate({ body: z.object({ alumniId: z.string(), topic: z.string().trim().min(3).max(100), message: z.string().trim().min(20, 'Tell the mentor a bit more (20+ characters)').max(1000) }) }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const a = await prisma.alumniProfile.findFirst({ where: { id: req.body.alumniId, collegeId: s.collegeId, verification: 'VERIFIED', openToMentoring: true } });
  if (!a) throw notFound('This mentor is not available');
  if (await prisma.mentorshipRequest.findFirst({ where: { studentId: s.id, alumniId: a.id, status: { in: ['PENDING', 'ACCEPTED'] } } })) throw conflict('You already have an open request with this mentor');
  const m = await prisma.mentorshipRequest.create({ data: { ...req.body, studentId: s.id } });
  await notify(a.userId, 'New mentorship request', req.body.topic, '/alumni/mentorship');
  res.status(201).json({ request: m });
}));

alumniRouter.get('/mentorship/mine', requireRole('STUDENT'), asyncHandler(async (req, res) => {
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  res.json({ requests: await prisma.mentorshipRequest.findMany({ where: { studentId: s.id }, orderBy: { createdAt: 'desc' }, include: { alumni: { select: { currentCompany: true, designation: true, user: { select: { name: true } } } } } }) });
}));

alumniRouter.get('/mentorship/incoming', requireRole('ALUMNI'), asyncHandler(async (req, res) => {
  const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  res.json({ requests: await prisma.mentorshipRequest.findMany({ where: { alumniId: p.id }, orderBy: { createdAt: 'desc' }, include: { student: { select: { graduationYear: true, department: { select: { name: true } }, user: { select: { name: true } } } } } }) });
}));

alumniRouter.patch('/mentorship/:id', requireRole('ALUMNI'), validate({ body: z.object({ status: z.enum(['ACCEPTED', 'DECLINED', 'COMPLETED']), response: z.string().max(1000).optional() }) }), asyncHandler(async (req, res) => {
  const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const m = await prisma.mentorshipRequest.findFirst({ where: { id: req.params.id, alumniId: p.id }, include: { student: true } });
  if (!m) throw notFound();
  await prisma.mentorshipRequest.update({ where: { id: m.id }, data: req.body });
  await notify(m.student.userId, `Mentorship request ${req.body.status.toLowerCase()}`, req.body.response, '/student/mentorship');
  res.json({ ok: true });
}));

// ── Referrals ──
alumniRouter.get('/referrals', requireRole('STUDENT', 'ALUMNI', 'TPO'), asyncHandler(async (req, res) => {
  const referrals = await prisma.referral.findMany({ where: { status: 'OPEN', alumni: { collegeId: tenantId(req), verification: 'VERIFIED' } }, orderBy: { createdAt: 'desc' }, include: { alumni: { select: { designation: true, currentCompany: true, user: { select: { name: true } } } } } });
  res.json({ referrals });
}));

alumniRouter.post('/referrals', requireRole('ALUMNI'), validate({ body: z.object({ company: z.string().trim().min(2), role: z.string().trim().min(2), details: z.string().trim().min(20).max(2000), applyUrl: z.string().url().optional().or(z.literal('')) }) }), asyncHandler(async (req, res) => {
  const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  if (p.verification !== 'VERIFIED') throw forbidden('Your profile must be verified by the college before you can post referrals');
  const r = await prisma.referral.create({ data: { ...req.body, applyUrl: req.body.applyUrl || null, alumniId: p.id } });
  const students = await prisma.user.findMany({ where: { collegeId: p.collegeId, role: 'STUDENT' }, select: { id: true } });
  await prisma.notification.createMany({ data: students.map((s) => ({ userId: s.id, title: `Referral opportunity: ${r.company}`, body: r.role, link: '/student/referrals' })) });
  res.status(201).json({ referral: r });
}));

alumniRouter.patch('/referrals/:id/close', requireRole('ALUMNI'), asyncHandler(async (req, res) => {
  const p = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: req.auth!.userId } });
  const r = await prisma.referral.updateMany({ where: { id: req.params.id, alumniId: p.id }, data: { status: 'CLOSED' } });
  if (!r.count) throw badRequest('Referral not found');
  res.json({ ok: true });
}));
