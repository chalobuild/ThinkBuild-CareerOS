import { vi } from 'vitest';
import { signAccessToken } from '../src/utils/crypto';

/** Deep-ish prisma mock: any model.method becomes a vi.fn() returning undefined unless configured. */
export const prismaMock: Record<string, Record<string, ReturnType<typeof vi.fn>>> = {};
const models = ['user', 'student', 'college', 'systemSetting', 'application', 'opportunity', 'auditLog', 'refreshToken', 'payment', 'subscription', 'notification', 'department', 'resume', 'tPOProfile', 'blogPost', 'contentReport'];
const methods = ['findUnique', 'findUniqueOrThrow', 'findFirst', 'findMany', 'count', 'create', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany', 'groupBy', 'aggregate', 'createMany'];
for (const m of models) { prismaMock[m] = {}; for (const f of methods) prismaMock[m][f] = vi.fn(); }
export const prisma = { ...prismaMock, $transaction: vi.fn() };

export const cookieFor = (role: 'STUDENT' | 'TPO' | 'RECRUITER' | 'ALUMNI' | 'SUPER_ADMIN', collegeId: string | null = 'college-a', userId = `user-${role}`) =>
  `access_token=${signAccessToken({ sub: userId, role, collegeId })}`;

export const activeUser = (role: string, collegeId: string | null = 'college-a') =>
  ({ id: `user-${role}`, role, collegeId, status: 'ACTIVE', college: collegeId ? { status: 'VERIFIED' } : null });
