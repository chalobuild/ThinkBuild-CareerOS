import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { hashPassword, randomPassword } from '../../utils/crypto';
import { conflict, notFound } from '../../utils/errors';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';
import { emailTemplates, sendEmail } from '../../services/mail';
import { notify } from '../../utils/notify';
import { cache } from '../../services/cache';

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole('SUPER_ADMIN'));

adminRouter.get('/stats', asyncHandler(async (_req, res) => {
  const [colleges, students, recruiters, alumni, tpos, activeSubs, revenue, pendingColleges, pendingRecruiters, openReports] = await Promise.all([
    prisma.college.count(),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.user.count({ where: { role: 'RECRUITER' } }),
    prisma.user.count({ where: { role: 'ALUMNI' } }),
    prisma.user.count({ where: { role: 'TPO' } }),
    prisma.subscription.count({ where: { status: { in: ['ACTIVE', 'TRIALING'] } } }),
    prisma.payment.aggregate({ where: { status: 'PAID' }, _sum: { amountInr: true } }),
    prisma.college.count({ where: { status: 'PENDING' } }),
    prisma.user.count({ where: { role: 'RECRUITER', status: 'PENDING' } }),
    prisma.contentReport.count({ where: { status: 'OPEN' } }),
  ]);
  const since = new Date(Date.now() - 180 * 86_400_000);
  const signups = await prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, role: true } });
  const byMonth = new Map<string, number>();
  for (const s of signups) {
    const k = s.createdAt.toISOString().slice(0, 7);
    byMonth.set(k, (byMonth.get(k) ?? 0) + 1);
  }
  const payments = await prisma.payment.findMany({ where: { status: 'PAID', paidAt: { gte: since } }, select: { amountInr: true, paidAt: true } });
  const revByMonth = new Map<string, number>();
  for (const p of payments) {
    const k = p.paidAt!.toISOString().slice(0, 7);
    revByMonth.set(k, (revByMonth.get(k) ?? 0) + p.amountInr);
  }
  res.json({
    totals: { colleges, students, recruiters, alumni, tpos, activeSubscriptions: activeSubs, revenueInr: revenue._sum.amountInr ?? 0 },
    attention: { pendingColleges, pendingRecruiters, openReports },
    signupsByMonth: [...byMonth].sort().map(([month, count]) => ({ month, count })),
    revenueByMonth: [...revByMonth].sort().map(([month, amount]) => ({ month, amount })),
  });
}));

// ── Colleges (tenants) ──
adminRouter.get('/colleges', validate({ query: pageQuery.extend({ status: z.enum(['PENDING', 'VERIFIED', 'SUSPENDED']).optional() }) }), asyncHandler(async (req, res) => {
  const { page, pageSize, q, status } = vq(req, pageQuery.extend({ status: z.enum(['PENDING', 'VERIFIED', 'SUSPENDED']).optional() }));
  const where = { ...(status && { status }), ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { code: { contains: q, mode: 'insensitive' as const } }] }) };
  const [rows, total] = await Promise.all([
    prisma.college.findMany({ where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' }, include: { _count: { select: { students: true } }, subscription: { include: { plan: true } } } }),
    prisma.college.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

const onboardSchema = z.object({
  name: z.string().trim().min(3),
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,30}$/, 'Use 2–30 lowercase letters, numbers or hyphens'),
  city: z.string().optional(),
  state: z.string().optional(),
  departments: z.array(z.string().trim().min(2)).default([]),
  tpoName: z.string().trim().min(2),
  tpoEmail: z.string().trim().toLowerCase().email(),
  planId: z.string().optional(),
});

adminRouter.post('/colleges', validate({ body: onboardSchema }), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof onboardSchema>;
  if (await prisma.college.findUnique({ where: { code: b.code } })) throw conflict('That college code is taken');
  if (await prisma.user.findUnique({ where: { email: b.tpoEmail } })) throw conflict('A user with the TPO email already exists');
  const temp = randomPassword();
  const college = await prisma.$transaction(async (tx) => {
    const c = await tx.college.create({
      data: {
        name: b.name, code: b.code, city: b.city, state: b.state, status: 'VERIFIED',
        departments: { create: b.departments.map((d) => ({ name: d, code: d.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() || d.slice(0, 4).toUpperCase() })) },
      },
    });
    await tx.user.create({
      data: {
        name: b.tpoName, email: b.tpoEmail, passwordHash: await hashPassword(temp), role: 'TPO', collegeId: c.id,
        tpoProfile: { create: { collegeId: c.id, designation: 'Training & Placement Officer' } },
      },
    });
    if (b.planId) await tx.subscription.create({ data: { collegeId: c.id, planId: b.planId, status: 'TRIALING', endsAt: new Date(Date.now() + 30 * 86_400_000) } });
    return c;
  });
  const mail = emailTemplates.collegeWelcome(b.tpoName, b.name, b.tpoEmail, temp);
  await sendEmail(b.tpoEmail, mail.subject, mail.html);
  await cache.del('public:colleges');
  await audit(req, 'college.onboard', 'College', college.id, { code: b.code });
  // The temporary password is returned once so the admin can share it if email isn't configured.
  res.status(201).json({ college, tpoTemporaryPassword: temp });
}));

adminRouter.patch('/colleges/:id/status', validate({ body: z.object({ status: z.enum(['PENDING', 'VERIFIED', 'SUSPENDED']) }) }), asyncHandler(async (req, res) => {
  const college = await prisma.college.update({ where: { id: req.params.id }, data: { status: req.body.status } });
  await cache.del('public:colleges');
  await audit(req, `college.${req.body.status.toLowerCase()}`, 'College', college.id);
  res.json({ college });
}));

// ── Users ──
const userQuery = pageQuery.extend({
  role: z.enum(['STUDENT', 'TPO', 'RECRUITER', 'ALUMNI', 'SUPER_ADMIN']).optional(),
  status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']).optional(),
});
adminRouter.get('/users', validate({ query: userQuery }), asyncHandler(async (req, res) => {
  const { page, pageSize, q, role, status } = vq(req, userQuery);
  const where = { ...(role && { role }), ...(status && { status }), ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] }) };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true, lastLoginAt: true, college: { select: { name: true } }, recruiterProfile: { select: { company: { select: { name: true } } } } },
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

adminRouter.patch('/users/:id/status', validate({ body: z.object({ status: z.enum(['ACTIVE', 'PENDING', 'SUSPENDED']) }) }), asyncHandler(async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  if (target.id === req.auth!.userId) throw conflict('You cannot change your own status');
  const user = await prisma.user.update({ where: { id: target.id }, data: { status: req.body.status } });
  if (req.body.status === 'SUSPENDED') await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (target.role === 'RECRUITER' && req.body.status === 'ACTIVE') {
    await prisma.company.updateMany({ where: { recruiters: { some: { userId: user.id } } }, data: { verification: 'VERIFIED' } });
    await notify(user.id, 'Your recruiter account is approved', 'You can now post opportunities.', '/recruiter');
  }
  await audit(req, `user.${req.body.status.toLowerCase()}`, 'User', user.id);
  res.json({ ok: true });
}));

// ── Plans & subscriptions ──
adminRouter.get('/plans', asyncHandler(async (_req, res) => {
  res.json({ plans: await prisma.subscriptionPlan.findMany({ orderBy: { priceInr: 'asc' }, include: { _count: { select: { subscriptions: true } } } }) });
}));
adminRouter.post('/plans', validate({ body: z.object({ name: z.string().min(2), priceInr: z.number().int().min(0), interval: z.enum(['MONTHLY', 'YEARLY']), maxStudents: z.number().int().min(1), features: z.array(z.string()).default([]) }) }), asyncHandler(async (req, res) => {
  const plan = await prisma.subscriptionPlan.create({ data: req.body });
  await audit(req, 'plan.create', 'SubscriptionPlan', plan.id);
  res.status(201).json({ plan });
}));
adminRouter.put('/colleges/:id/subscription', validate({ body: z.object({ planId: z.string(), status: z.enum(['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED']), endsAt: z.coerce.date().optional() }) }), asyncHandler(async (req, res) => {
  const sub = await prisma.subscription.upsert({
    where: { collegeId: req.params.id },
    create: { collegeId: req.params.id, ...req.body },
    update: req.body,
  });
  await audit(req, 'subscription.update', 'Subscription', sub.id);
  res.json({ subscription: sub });
}));
adminRouter.post('/colleges/:id/payments', validate({ body: z.object({ amountInr: z.number().int().min(1), reference: z.string().optional() }) }), asyncHandler(async (req, res) => {
  const sub = await prisma.subscription.findUnique({ where: { collegeId: req.params.id } });
  if (!sub) throw notFound('This college has no subscription yet');
  const payment = await prisma.payment.create({ data: { subscriptionId: sub.id, amountInr: req.body.amountInr, reference: req.body.reference, status: 'PAID', paidAt: new Date() } });
  await prisma.subscription.update({ where: { id: sub.id }, data: { status: 'ACTIVE' } });
  await audit(req, 'payment.record', 'Payment', payment.id);
  res.status(201).json({ payment });
}));

// ── Audit logs & platform announcements ──
adminRouter.get('/audit-logs', validate({ query: pageQuery.extend({ action: z.string().optional() }) }), asyncHandler(async (req, res) => {
  const { page, pageSize, action } = vq(req, pageQuery.extend({ action: z.string().optional() }));
  const where = action ? { action: { contains: action } } : {};
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true, role: true } } } }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));

adminRouter.post('/announcements', validate({ body: z.object({ title: z.string().min(3), body: z.string().min(3) }) }), asyncHandler(async (req, res) => {
  const a = await prisma.announcement.create({ data: { ...req.body, authorId: req.auth!.userId, collegeId: null } });
  await audit(req, 'announcement.platform', 'Announcement', a.id);
  res.status(201).json({ announcement: a });
}));

// ── Roles & permissions (read-only matrix of what the RBAC layer enforces) ──
const PERMISSIONS = [
  { area: 'Own profile & applications', STUDENT: true, TPO: false, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: false },
  { area: 'View/verify students of own college', STUDENT: false, TPO: true, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Publish on-campus opportunities', STUDENT: false, TPO: true, RECRUITER: 'after college approval', ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Publish off-campus opportunities', STUDENT: 'share link (verified by TPO)', TPO: true, RECRUITER: true, ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Review applicants / schedule interviews', STUDENT: false, TPO: 'own students', RECRUITER: 'own postings', ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Search candidates by skill', STUDENT: false, TPO: true, RECRUITER: 'approving colleges only', ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Mentorship & referrals', STUDENT: 'request', TPO: 'view', RECRUITER: false, ALUMNI: 'offer', SUPER_ADMIN: false },
  { area: 'Community posts & comments', STUDENT: true, TPO: true, RECRUITER: false, ALUMNI: true, SUPER_ADMIN: 'moderate' },
  { area: 'Moderate community content', STUDENT: false, TPO: 'own college', RECRUITER: false, ALUMNI: false, SUPER_ADMIN: 'all' },
  { area: 'AI assistant', STUDENT: true, TPO: false, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: false },
  { area: 'Onboard / suspend colleges', STUDENT: false, TPO: false, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: true },
  { area: 'Approve recruiters, suspend users', STUDENT: false, TPO: false, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: true },
  { area: 'Plans, billing, audit logs', STUDENT: false, TPO: false, RECRUITER: false, ALUMNI: false, SUPER_ADMIN: true },
];
adminRouter.get('/permissions', (_req, res) => res.json({ permissions: PERMISSIONS }));

// ── System settings (key/value) ──
const DEFAULT_SETTINGS = { maintenanceMode: false, allowRecruiterSignups: true, allowAlumniSignups: true, supportEmail: 'support@careeros.example' };
adminRouter.get('/settings', asyncHandler(async (_req, res) => {
  const rows = await prisma.systemSetting.findMany();
  res.json({ settings: { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } });
}));
adminRouter.put('/settings', validate({ body: z.object({ maintenanceMode: z.boolean().optional(), allowRecruiterSignups: z.boolean().optional(), allowAlumniSignups: z.boolean().optional(), supportEmail: z.string().email().optional() }) }), asyncHandler(async (req, res) => {
  for (const [key, value] of Object.entries(req.body)) {
    await prisma.systemSetting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
  }
  await cache.del('system:settings');
  await audit(req, 'system.settings_update', 'SystemSetting', undefined, req.body);
  res.json({ ok: true });
}));

// ── Payments ledger ──
adminRouter.get('/payments', validate({ query: pageQuery }), asyncHandler(async (req, res) => {
  const { page, pageSize } = vq(req, pageQuery);
  const [rows, total] = await Promise.all([
    prisma.payment.findMany({ ...paginate(page, pageSize), orderBy: { createdAt: 'desc' }, include: { subscription: { select: { college: { select: { name: true } }, plan: { select: { name: true } } } } } }),
    prisma.payment.count(),
  ]);
  res.json({ data: rows, meta: pageMeta(page, pageSize, total) });
}));
