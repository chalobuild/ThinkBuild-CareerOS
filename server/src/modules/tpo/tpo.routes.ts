import { Router } from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { badRequest, conflict, notFound } from '../../utils/errors';
import { hashPassword, randomPassword } from '../../utils/crypto';
import { notify } from '../../utils/notify';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';
import { sendEmail } from '../../services/mail';
import { cache } from '../../services/cache';

export const tpoRouter = Router();
tpoRouter.use(authenticate, requireRole('TPO'));

const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// ── Students ──
const studentQuery = pageQuery.extend({
  departmentId: z.string().optional(),
  verification: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
  placementStatus: z.enum(['UNPLACED', 'PLACED', 'OPTED_OUT']).optional(),
  graduationYear: z.coerce.number().optional(),
});
tpoRouter.get('/students', validate({ query: studentQuery }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const { page, pageSize, q, departmentId, verification, placementStatus, graduationYear } = vq(req, studentQuery);
  const where: Prisma.StudentWhereInput = {
    collegeId: cid,
    ...(departmentId && { departmentId }), ...(verification && { verification }), ...(placementStatus && { placementStatus }), ...(graduationYear && { graduationYear }),
    ...(q && { OR: [{ user: { name: { contains: q, mode: 'insensitive' } } }, { user: { email: { contains: q, mode: 'insensitive' } } }, { enrollmentNo: { contains: q, mode: 'insensitive' } }] }),
  };
  const [rows, total] = await Promise.all([
    prisma.student.findMany({
      where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' },
      include: { user: { select: { name: true, email: true, status: true } }, department: { select: { name: true } }, _count: { select: { applications: true, resumes: true } } },
    }),
    prisma.student.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

tpoRouter.get('/students/:id', asyncHandler(async (req, res) => {
  const student = await prisma.student.findFirst({
    where: { id: req.params.id, collegeId: tenantId(req) },
    include: {
      user: { select: { name: true, email: true } }, department: true, skills: { include: { skill: true } }, certifications: true,
      resumes: { select: { id: true, label: true, fileName: true, isPrimary: true } },
      applications: { include: { opportunity: { select: { title: true, companyName: true } } }, orderBy: { appliedAt: 'desc' }, take: 20 },
    },
  });
  if (!student) throw notFound();
  res.json({ student });
}));

tpoRouter.patch('/students/:id/verify', validate({ body: z.object({ verification: z.enum(['VERIFIED', 'REJECTED', 'PENDING']), note: z.string().optional() }) }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findFirst({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!s) throw notFound();
  await prisma.student.update({ where: { id: s.id }, data: { verification: req.body.verification } });
  await notify(s.userId, req.body.verification === 'VERIFIED' ? 'Your profile is verified' : 'Your profile needs changes', req.body.note, '/student/profile');
  await audit(req, `student.${req.body.verification.toLowerCase()}`, 'Student', s.id);
  res.json({ ok: true });
}));

tpoRouter.post('/students/verify-bulk', validate({ body: z.object({ ids: z.array(z.string()).min(1).max(500) }) }), asyncHandler(async (req, res) => {
  const r = await prisma.student.updateMany({ where: { id: { in: req.body.ids }, collegeId: tenantId(req) }, data: { verification: 'VERIFIED' } });
  await audit(req, 'student.verify_bulk', 'Student', undefined, { count: r.count });
  res.json({ updated: r.count });
}));

// Manually record or confirm a placement (e.g. confirming a student-reported off-campus offer).
tpoRouter.patch('/students/:id/placement', validate({ body: z.object({ placementStatus: z.enum(['UNPLACED', 'PLACED', 'OPTED_OUT']), company: z.string().optional(), packageLpa: z.number().min(0).max(1000).optional() }) }), asyncHandler(async (req, res) => {
  const s = await prisma.student.findFirst({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!s) throw notFound();
  const placed = req.body.placementStatus === 'PLACED';
  await prisma.student.update({ where: { id: s.id }, data: { placementStatus: req.body.placementStatus, placedCompany: placed ? req.body.company : null, placedPackageLpa: placed ? req.body.packageLpa : null } });
  await cache.del(`analytics:tpo:${s.collegeId}`);
  await audit(req, 'student.placement_update', 'Student', s.id, req.body);
  res.json({ ok: true });
}));

// ── Bulk import (CSV) ──
const importRow = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  enrollmentNo: z.string().trim().min(2),
  department: z.string().trim().optional(),
  graduationYear: z.coerce.number().int().min(2020).max(2040),
  cgpa: z.coerce.number().min(0).max(10).optional().or(z.literal('').transform(() => undefined)),
  backlogs: z.coerce.number().int().min(0).optional().or(z.literal('').transform(() => undefined)),
  phone: z.string().trim().optional(),
});

tpoRouter.post('/students/import', csvUpload.single('file'), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  if (!req.file) throw badRequest('Attach a CSV file. Excel users can use File → Save As → CSV.');
  let records: Record<string, string>[];
  try {
    records = parse(req.file.buffer, { columns: (h: string[]) => h.map((x) => x.trim().replace(/\s+/g, '').replace(/^./, (c) => c.toLowerCase())), skip_empty_lines: true, trim: true, bom: true });
  } catch {
    throw badRequest('We could not read that file. Check that it is a valid CSV.');
  }
  if (records.length === 0) throw badRequest('The file has no rows');
  if (records.length > 1000) throw badRequest('Import up to 1,000 students at a time');

  const departments = await prisma.department.findMany({ where: { collegeId: cid } });
  const depByName = new Map(departments.flatMap((d) => [[d.name.toLowerCase(), d.id], [d.code.toLowerCase(), d.id]] as [string, string][]));
  const results = { created: 0, skipped: 0, errors: [] as { row: number; email?: string; message: string }[] };

  for (const [i, raw] of records.entries()) {
    const rowNo = i + 2; // header is row 1
    const parsed = importRow.safeParse(raw);
    if (!parsed.success) { results.errors.push({ row: rowNo, email: raw.email, message: Object.values(parsed.error.flatten().fieldErrors).flat().join(', ') }); continue; }
    const r = parsed.data;
    if (await prisma.user.findUnique({ where: { email: r.email } })) { results.skipped++; results.errors.push({ row: rowNo, email: r.email, message: 'Email already registered' }); continue; }
    if (await prisma.student.findUnique({ where: { collegeId_enrollmentNo: { collegeId: cid, enrollmentNo: r.enrollmentNo } } })) { results.skipped++; results.errors.push({ row: rowNo, email: r.email, message: 'Enrollment number already exists' }); continue; }
    const depId = r.department ? depByName.get(r.department.toLowerCase()) : undefined;
    if (r.department && !depId) { results.errors.push({ row: rowNo, email: r.email, message: `Unknown department "${r.department}"` }); continue; }
    const temp = randomPassword();
    await prisma.user.create({
      data: {
        name: r.name, email: r.email, passwordHash: await hashPassword(temp), role: 'STUDENT', collegeId: cid,
        student: { create: { collegeId: cid, enrollmentNo: r.enrollmentNo, graduationYear: r.graduationYear, departmentId: depId, cgpa: r.cgpa, backlogs: r.backlogs ?? 0, phone: r.phone, verification: 'VERIFIED' } },
      },
    });
    void sendEmail(r.email, 'Your CareerOS account', `<p>Hi ${r.name},</p><p>Your college has set up your CareerOS account. Sign in with <b>${r.email}</b> and the temporary password <code>${temp}</code>, then change it.</p>`);
    results.created++;
  }
  await audit(req, 'student.import', 'Student', undefined, { created: results.created, skipped: results.skipped, errors: results.errors.length });
  res.json(results);
}));

// ── Departments ──
tpoRouter.get('/departments', asyncHandler(async (req, res) => {
  res.json({ departments: await prisma.department.findMany({ where: { collegeId: tenantId(req) }, orderBy: { name: 'asc' }, include: { _count: { select: { students: true } } } }) });
}));
tpoRouter.post('/departments', validate({ body: z.object({ name: z.string().trim().min(2), code: z.string().trim().min(2).max(8).toUpperCase() }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  if (await prisma.department.findUnique({ where: { collegeId_code: { collegeId: cid, code: req.body.code } } })) throw conflict('That department code already exists');
  const d = await prisma.department.create({ data: { ...req.body, collegeId: cid } });
  res.status(201).json({ department: d });
}));

// ── Alumni verification ──
tpoRouter.get('/alumni', asyncHandler(async (req, res) => {
  const alumni = await prisma.alumniProfile.findMany({ where: { collegeId: tenantId(req) }, include: { user: { select: { name: true, email: true, status: true } } }, orderBy: { verification: 'asc' } });
  res.json({ alumni });
}));
tpoRouter.patch('/alumni/:id/verify', validate({ body: z.object({ approve: z.boolean() }) }), asyncHandler(async (req, res) => {
  const p = await prisma.alumniProfile.findFirst({ where: { id: req.params.id, collegeId: tenantId(req) } });
  if (!p) throw notFound();
  await prisma.$transaction([
    prisma.alumniProfile.update({ where: { id: p.id }, data: { verification: req.body.approve ? 'VERIFIED' : 'REJECTED' } }),
    prisma.user.update({ where: { id: p.userId }, data: { status: req.body.approve ? 'ACTIVE' : 'SUSPENDED' } }),
  ]);
  await notify(p.userId, req.body.approve ? 'Your alumni profile is verified' : 'Your alumni request was declined');
  await audit(req, req.body.approve ? 'alumni.verify' : 'alumni.reject', 'AlumniProfile', p.id);
  res.json({ ok: true });
}));

// ── Companies & recruiters that interact with this college ──
tpoRouter.get('/companies', asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const companies = await prisma.company.findMany({
    where: { opportunities: { some: { OR: [{ collegeId: cid }, { targets: { some: { collegeId: cid } } }] } } },
    include: { recruiters: { select: { designation: true, user: { select: { name: true, email: true, status: true } } } }, _count: { select: { opportunities: true } } },
    orderBy: { name: 'asc' },
  });
  res.json({ companies });
}));

tpoRouter.get('/off-campus/reported', asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const [pendingLinks, reported] = await Promise.all([
    prisma.opportunity.findMany({ where: { collegeId: cid, status: 'PENDING_VERIFICATION' }, include: { submittedBy: { select: { enrollmentNo: true, user: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' } }),
    prisma.application.findMany({ where: { collegeId: cid, opportunity: { mode: 'OFF_CAMPUS' }, status: { in: ['OFFERED', 'SELECTED'] } }, include: { opportunity: { select: { title: true, companyName: true } }, student: { select: { id: true, placementStatus: true, user: { select: { name: true } } } } }, orderBy: { updatedAt: 'desc' } }),
  ]);
  res.json({ pendingLinks, reported });
}));

tpoRouter.get('/students/export/csv', asyncHandler(async (req, res) => {
  const rows = await prisma.student.findMany({ where: { collegeId: tenantId(req) }, include: { user: true, department: true }, orderBy: { enrollmentNo: 'asc' } });
  // Guard against CSV/Excel formula injection from user-controlled text.
  const esc = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const header = ['Name', 'Email', 'Enrollment', 'Department', 'Grad Year', 'CGPA', 'Backlogs', 'Verification', 'Placement', 'Company', 'Package LPA'];
  const lines = rows.map((s) => [s.user.name, s.user.email, s.enrollmentNo, s.department?.name, s.graduationYear, s.cgpa, s.backlogs, s.verification, s.placementStatus, s.placedCompany, s.placedPackageLpa].map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="students.csv"');
  res.send([header.map(esc).join(','), ...lines].join('\n'));
}));

// ── College settings (stored in College.config) & subscription ──
const settingsSchema = z.object({
  allowPlacedToApply: z.boolean().optional(),
  placementSeasonLabel: z.string().max(40).optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
});
tpoRouter.get('/settings', asyncHandler(async (req, res) => {
  const c = await prisma.college.findUniqueOrThrow({ where: { id: tenantId(req) }, include: { subscription: { include: { plan: true } } } });
  const studentCount = await prisma.student.count({ where: { collegeId: c.id } });
  res.json({ name: c.name, code: c.code, config: c.config, subscription: c.subscription, studentCount });
}));
tpoRouter.patch('/settings', validate({ body: settingsSchema }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  const c = await prisma.college.findUniqueOrThrow({ where: { id: cid }, select: { config: true } });
  const config = { ...(c.config as object), ...req.body };
  await prisma.college.update({ where: { id: cid }, data: { config } });
  await audit(req, 'college.settings_update', 'College', cid, req.body);
  res.json({ config });
}));
tpoRouter.patch('/students/:id/department', validate({ body: z.object({ departmentId: z.string() }) }), asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  if (!(await prisma.department.findFirst({ where: { id: req.body.departmentId, collegeId: cid } }))) throw badRequest('Unknown department');
  const r = await prisma.student.updateMany({ where: { id: req.params.id, collegeId: cid }, data: { departmentId: req.body.departmentId } });
  if (!r.count) throw notFound();
  await cache.del(`analytics:tpo:${cid}`);
  res.json({ ok: true });
}));
