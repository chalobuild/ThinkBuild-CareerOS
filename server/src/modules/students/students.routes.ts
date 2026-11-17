import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { badRequest, forbidden, notFound } from '../../utils/errors';
import { checkEligibility } from '../../utils/eligibility';
import { getObject, makeKey, putObject, deleteObject } from '../../services/storage';
import { extractText, sniffMime } from '../../services/textExtract';

export const studentRouter = Router();
export const resumeFileRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

async function me(userId: string) {
  const s = await prisma.student.findUnique({ where: { userId } });
  if (!s) throw notFound('Student profile not found');
  return s;
}

studentRouter.use(authenticate, requireRole('STUDENT'));

studentRouter.get('/me', asyncHandler(async (req, res) => {
  const student = await prisma.student.findUniqueOrThrow({
    where: { userId: req.auth!.userId },
    include: {
      user: { select: { name: true, email: true } },
      department: { select: { id: true, name: true } },
      course: { select: { id: true, name: true } },
      skills: { include: { skill: true } },
      certifications: { orderBy: { issuedOn: 'desc' } },
      resumes: { orderBy: { createdAt: 'desc' }, select: { id: true, label: true, fileName: true, sizeBytes: true, isPrimary: true, createdAt: true, textContent: false } },
    },
  });
  res.json({ student });
}));

const profileSchema = z.object({
  departmentId: z.string().nullable().optional(),
  courseId: z.string().nullable().optional(),
  graduationYear: z.number().int().min(2020).max(2040).optional(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  backlogs: z.number().int().min(0).max(30).optional(),
  phone: z.string().regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number').nullable().optional().or(z.literal('')),
  bio: z.string().max(600).nullable().optional(),
  linkedinUrl: z.string().url().nullable().optional().or(z.literal('')),
  githubUrl: z.string().url().nullable().optional().or(z.literal('')),
  portfolioUrl: z.string().url().nullable().optional().or(z.literal('')),
});

studentRouter.patch('/me', validate({ body: profileSchema }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const s = await me(req.auth!.userId);
  const b = req.body as z.infer<typeof profileSchema>;
  if (b.departmentId) {
    if (!(await prisma.department.findFirst({ where: { id: b.departmentId, collegeId: cid } }))) throw badRequest('Choose a department from your college');
  }
  const clean = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v === '' ? null : v]));
  // Changing academic fields re-queues verification so TPOs see fresh data.
  const academicChanged = ['cgpa', 'backlogs', 'departmentId', 'graduationYear'].some((k) => k in b);
  const student = await prisma.student.update({ where: { id: s.id }, data: { ...clean, ...(academicChanged && { verification: 'PENDING' as const }) } });
  res.json({ student });
}));

studentRouter.put('/me/skills', validate({ body: z.object({ skills: z.array(z.object({ name: z.string().trim().min(1).max(40), level: z.number().int().min(1).max(5).default(3) })).max(40) }) }), asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  const items = req.body.skills as { name: string; level: number }[];
  await prisma.$transaction(async (tx) => {
    await tx.studentSkill.deleteMany({ where: { studentId: s.id } });
    for (const it of items) {
      const skill = await tx.skill.upsert({ where: { name: it.name }, create: { name: it.name }, update: {} });
      await tx.studentSkill.upsert({ where: { studentId_skillId: { studentId: s.id, skillId: skill.id } }, create: { studentId: s.id, skillId: skill.id, level: it.level }, update: { level: it.level } });
    }
  });
  res.json({ ok: true });
}));

studentRouter.post('/me/certifications', validate({ body: z.object({ title: z.string().min(2), issuer: z.string().min(2), issuedOn: z.coerce.date().optional(), credential: z.string().url().optional().or(z.literal('')) }) }), asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  const cert = await prisma.certification.create({ data: { ...req.body, credential: req.body.credential || null, studentId: s.id } });
  res.status(201).json({ certification: cert });
}));
studentRouter.delete('/me/certifications/:id', asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  await prisma.certification.deleteMany({ where: { id: req.params.id, studentId: s.id } });
  res.json({ ok: true });
}));

// ── Resumes ──
studentRouter.post('/me/resumes', upload.single('file'), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const s = await me(req.auth!.userId);
  const file = req.file;
  if (!file) throw badRequest('Choose a PDF or DOCX file to upload');
  const mime = sniffMime(file.buffer);
  if (!mime) throw badRequest('Only PDF and DOCX resumes are accepted');
  if ((await prisma.resume.count({ where: { studentId: s.id } })) >= 5) throw badRequest('You can keep up to 5 resumes. Delete one to upload another.');
  const key = makeKey(['colleges', cid, 'resumes', s.id], file.originalname);
  await putObject(key, file.buffer, mime);
  const text = await extractText(file.buffer, mime);
  const first = (await prisma.resume.count({ where: { studentId: s.id } })) === 0;
  const resume = await prisma.resume.create({
    data: {
      studentId: s.id, label: String(req.body.label || file.originalname).slice(0, 80), fileKey: key,
      fileName: file.originalname.slice(0, 200), mimeType: mime, sizeBytes: file.size, textContent: text, isPrimary: first,
    },
    select: { id: true, label: true, fileName: true, sizeBytes: true, isPrimary: true, createdAt: true },
  });
  res.status(201).json({ resume, textExtracted: Boolean(text) });
}));

studentRouter.patch('/me/resumes/:id/primary', asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  const r = await prisma.resume.findFirst({ where: { id: req.params.id, studentId: s.id } });
  if (!r) throw notFound();
  await prisma.$transaction([
    prisma.resume.updateMany({ where: { studentId: s.id }, data: { isPrimary: false } }),
    prisma.resume.update({ where: { id: r.id }, data: { isPrimary: true } }),
  ]);
  res.json({ ok: true });
}));

studentRouter.delete('/me/resumes/:id', asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  const r = await prisma.resume.findFirst({ where: { id: req.params.id, studentId: s.id } });
  if (!r) throw notFound();
  await prisma.resume.delete({ where: { id: r.id } });
  await deleteObject(r.fileKey).catch(() => undefined);
  res.json({ ok: true });
}));

// ── Dashboard summary ──
studentRouter.get('/me/dashboard', asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const s = await prisma.student.findUniqueOrThrow({ where: { userId: req.auth!.userId }, include: { skills: true, resumes: { select: { id: true } }, certifications: { select: { id: true } } } });
  const [apps, drives, announcements, openCount] = await Promise.all([
    prisma.application.groupBy({ by: ['status'], where: { studentId: s.id }, _count: true }),
    prisma.placementDrive.findMany({ where: { collegeId: cid, scheduledAt: { gte: new Date() }, status: { not: 'CANCELLED' } }, orderBy: { scheduledAt: 'asc' }, take: 5 }),
    prisma.announcement.findMany({ where: { OR: [{ collegeId: cid }, { collegeId: null }] }, orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }], take: 5 }),
    prisma.opportunity.count({ where: { status: 'PUBLISHED', OR: [{ collegeId: cid }, { targets: { some: { collegeId: cid, approval: 'VERIFIED' } } }, { collegeId: null, mode: 'OFF_CAMPUS' }], deadline: { gte: new Date() } } }),
  ]);
  const checklist = [
    { key: 'cgpa', label: 'Add your CGPA and backlogs', done: s.cgpa != null },
    { key: 'department', label: 'Select your department', done: Boolean(s.departmentId) },
    { key: 'skills', label: 'List at least 3 skills', done: s.skills.length >= 3 },
    { key: 'resume', label: 'Upload a resume', done: s.resumes.length > 0 },
    { key: 'links', label: 'Add LinkedIn or GitHub', done: Boolean(s.linkedinUrl || s.githubUrl) },
    { key: 'verified', label: 'Get verified by your TPO', done: s.verification === 'VERIFIED' },
  ];
  res.json({
    verification: s.verification,
    placementStatus: s.placementStatus,
    completeness: Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100),
    checklist,
    applicationsByStatus: Object.fromEntries(apps.map((a) => [a.status, a._count])),
    upcomingDrives: drives,
    announcements,
    openOpportunities: openCount,
  });
}));

// ── Eligibility checker for a given opportunity (student's own facts vs rules) ──
studentRouter.get('/me/eligibility/:opportunityId', asyncHandler(async (req, res) => {
  const s = await me(req.auth!.userId);
  const o = await prisma.opportunity.findUnique({ where: { id: req.params.opportunityId } });
  if (!o) throw notFound();
  res.json(checkEligibility({
    minCgpa: o.minCgpa ? Number(o.minCgpa) : null, maxBacklogs: o.maxBacklogs,
    eligibleDepartmentIds: o.eligibleDepartmentIds, eligibleGradYears: o.eligibleGradYears,
  }, { cgpa: s.cgpa ? Number(s.cgpa) : null, backlogs: s.backlogs, departmentId: s.departmentId, graduationYear: s.graduationYear }));
}));

// ── Resume file download, shared by student, college TPO and the recruiter who received an application ──
resumeFileRouter.get('/:id/file', authenticate, asyncHandler(async (req, res) => {
  const r = await prisma.resume.findUnique({ where: { id: req.params.id }, include: { student: { select: { userId: true, collegeId: true } } } });
  if (!r) throw notFound();
  const a = req.auth!;
  let allowed = a.role === 'SUPER_ADMIN' || r.student.userId === a.userId || (a.role === 'TPO' && r.student.collegeId === a.collegeId);
  if (!allowed && a.role === 'RECRUITER') {
    allowed = Boolean(await prisma.application.findFirst({ where: { studentId: r.studentId, opportunity: { company: { recruiters: { some: { userId: a.userId } } } } } }));
  }
  if (!allowed) throw forbidden();
  const buf = await getObject(r.fileKey);
  res.setHeader('Content-Type', r.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(r.fileName)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buf);
}));
