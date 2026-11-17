import { Router, type Response } from 'express';
import { z } from 'zod';
import type { User } from '@prisma/client';
import { prisma } from '../../config/db';
import { env, isProd } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { authLimiter } from '../../middleware/security';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { badRequest, conflict, notFound, unauthorized } from '../../utils/errors';
import {
  hashPassword, hashToken, newRefreshToken, signAccessToken, verifyPassword,
} from '../../utils/crypto';
import { notifyMany } from '../../utils/notify';
import { cache } from '../../services/cache';

export async function systemSettings() {
  return cache.wrap('system:settings', 30, async () => {
    const rows = await prisma.systemSetting.findMany();
    return { allowRecruiterSignups: true, allowAlumniSignups: true, maintenanceMode: false, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as { allowRecruiterSignups: boolean; allowAlumniSignups: boolean; maintenanceMode: boolean };
  });
}

export const authRouter = Router();

const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/\d/, 'Include a number');
const email = z.string().trim().toLowerCase().email('Enter a valid email address');
const base = { name: z.string().trim().min(2, 'Enter your full name').max(100), email, password };

function setCookies(res: Response, access: string, refresh: string) {
  const common = { httpOnly: true, secure: isProd, sameSite: 'lax' as const, domain: env.COOKIE_DOMAIN || undefined };
  res.cookie('access_token', access, { ...common, maxAge: env.ACCESS_TOKEN_TTL_MIN * 60_000, path: '/' });
  res.cookie('refresh_token', refresh, {
    ...common,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 86_400_000,
    path: '/api/auth', // refresh cookie is only sent to auth endpoints
  });
}

async function startSession(res: Response, user: Pick<User, 'id' | 'role' | 'collegeId'>, userAgent?: string) {
  const refresh = newRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refresh),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      userAgent: userAgent?.slice(0, 200),
    },
  });
  setCookies(res, signAccessToken({ sub: user.id, role: user.role, collegeId: user.collegeId }), refresh);
}

const publicUser = (u: User) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, collegeId: u.collegeId, avatarUrl: u.avatarUrl,
});

async function collegeByCode(code: string) {
  const college = await prisma.college.findUnique({ where: { code: code.trim().toLowerCase() } });
  if (!college || college.status !== 'VERIFIED') throw badRequest('That college code is not active on CareerOS');
  return college;
}

// ── Registration ──
authRouter.post(
  '/register/student',
  authLimiter,
  validate({
    body: z.object({
      ...base,
      collegeCode: z.string().min(2),
      enrollmentNo: z.string().trim().min(2),
      graduationYear: z.coerce.number().int().min(2020).max(2040),
      departmentId: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const college = await collegeByCode(b.collegeCode);
    if (await prisma.user.findUnique({ where: { email: b.email } })) throw conflict('An account with this email already exists');
    if (await prisma.student.findUnique({ where: { collegeId_enrollmentNo: { collegeId: college.id, enrollmentNo: b.enrollmentNo } } }))
      throw conflict('This enrollment number is already registered');
    if (b.departmentId) {
      const dep = await prisma.department.findFirst({ where: { id: b.departmentId, collegeId: college.id } });
      if (!dep) throw badRequest('Choose a department from your college');
    }
    const user = await prisma.user.create({
      data: {
        name: b.name, email: b.email, passwordHash: await hashPassword(b.password), role: 'STUDENT', collegeId: college.id,
        student: { create: { collegeId: college.id, enrollmentNo: b.enrollmentNo, graduationYear: b.graduationYear, departmentId: b.departmentId } },
      },
    });
    const tpos = await prisma.user.findMany({ where: { collegeId: college.id, role: 'TPO' }, select: { id: true } });
    await notifyMany(tpos.map((t) => t.id), 'New student registered', `${b.name} is waiting for profile verification`, '/tpo/students');
    await startSession(res, user, req.get('user-agent'));
    res.status(201).json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/register/recruiter',
  authLimiter,
  validate({
    body: z.object({
      ...base,
      companyName: z.string().trim().min(2),
      website: z.string().url().optional().or(z.literal('')),
      industry: z.string().optional(),
      designation: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    if (!(await systemSettings()).allowRecruiterSignups) throw badRequest('Recruiter sign-ups are currently closed');
    if (await prisma.user.findUnique({ where: { email: b.email } })) throw conflict('An account with this email already exists');
    const user = await prisma.user.create({
      data: {
        name: b.name, email: b.email, passwordHash: await hashPassword(b.password), role: 'RECRUITER', status: 'PENDING',
        recruiterProfile: {
          create: {
            designation: b.designation,
            company: { create: { name: b.companyName, website: b.website || null, industry: b.industry } },
          },
        },
      },
    });
    const admins = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN' }, select: { id: true } });
    await notifyMany(admins.map((a) => a.id), 'Recruiter awaiting approval', `${b.companyName} (${b.name})`, '/admin/users');
    await startSession(res, user, req.get('user-agent'));
    res.status(201).json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/register/alumni',
  authLimiter,
  validate({
    body: z.object({
      ...base,
      collegeCode: z.string().min(2),
      graduationYear: z.coerce.number().int().min(1990).max(2040),
      currentCompany: z.string().optional(),
      designation: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    if (!(await systemSettings()).allowAlumniSignups) throw badRequest('Alumni sign-ups are currently closed');
    const college = await collegeByCode(b.collegeCode);
    if (await prisma.user.findUnique({ where: { email: b.email } })) throw conflict('An account with this email already exists');
    const user = await prisma.user.create({
      data: {
        name: b.name, email: b.email, passwordHash: await hashPassword(b.password), role: 'ALUMNI', status: 'PENDING', collegeId: college.id,
        alumniProfile: { create: { collegeId: college.id, graduationYear: b.graduationYear, currentCompany: b.currentCompany, designation: b.designation } },
      },
    });
    const tpos = await prisma.user.findMany({ where: { collegeId: college.id, role: 'TPO' }, select: { id: true } });
    await notifyMany(tpos.map((t) => t.id), 'Alumni awaiting verification', b.name, '/tpo/alumni');
    await startSession(res, user, req.get('user-agent'));
    res.status(201).json({ user: publicUser(user) });
  }),
);

// ── Session ──
authRouter.post(
  '/login',
  authLimiter,
  validate({ body: z.object({ email, password: z.string().min(1, 'Enter your password') }) }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    // Same message for unknown email and wrong password to avoid account enumeration.
    if (!user || !(await verifyPassword(req.body.password, user.passwordHash))) throw unauthorized('Email or password is incorrect');
    if (user.status === 'SUSPENDED') throw unauthorized('This account is suspended. Contact your administrator.');
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await startSession(res, user, req.get('user-agent'));
    await prisma.auditLog.create({ data: { actorId: user.id, collegeId: user.collegeId, action: 'auth.login', entity: 'User', entityId: user.id, ip: req.ip } });
    res.json({ user: publicUser(user) });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.refresh_token;
    if (!token) throw unauthorized();
    const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
    if (!row || row.revokedAt || row.expiresAt < new Date() || row.user.status === 'SUSPENDED') throw unauthorized('Your session has expired');
    // Rotation: the used token is revoked and a new pair is issued.
    await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
    await startSession(res, row.user, req.get('user-agent'));
    res.json({ user: publicUser(row.user) });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.refresh_token;
    if (token) await prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/api/auth' });
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { college: { select: { id: true, name: true, code: true, logoUrl: true } }, recruiterProfile: { include: { company: true } } },
    });
    if (!user) throw notFound();
    res.json({ user: { ...publicUser(user), college: user.college, company: user.recruiterProfile?.company ?? null } });
  }),
);

authRouter.post(
  '/change-password',
  authenticate,
  validate({ body: z.object({ currentPassword: z.string().min(1), newPassword: password }) }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.userId } });
    if (!(await verifyPassword(req.body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(req.body.newPassword) } });
    await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(req, 'auth.change_password', 'User', user.id);
    res.json({ ok: true });
  }),
);
