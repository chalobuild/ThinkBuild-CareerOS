import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import type { AuthContext } from '../../middleware/auth';

/** Prisma filter: opportunities a student of `collegeId` is allowed to see. */
export const studentVisibility = (collegeId: string): Prisma.OpportunityWhereInput => ({
  status: 'PUBLISHED',
  OR: [
    { collegeId },
    { targets: { some: { collegeId, approval: 'VERIFIED' } } },
    { collegeId: null, mode: 'OFF_CAMPUS' },
  ],
});

/** Prisma filter: opportunities a TPO can manage/see for their college. */
export const tpoVisibility = (collegeId: string): Prisma.OpportunityWhereInput => ({
  OR: [{ collegeId }, { targets: { some: { collegeId } } }],
});

export async function recruiterCompanyId(userId: string) {
  const p = await prisma.recruiterProfile.findUnique({ where: { userId }, select: { companyId: true } });
  return p?.companyId ?? null;
}

/** Can this user manage (edit / review applicants for) the opportunity? */
export async function canManage(auth: AuthContext, opportunityId: string) {
  const o = await prisma.opportunity.findUnique({ where: { id: opportunityId }, include: { targets: { select: { collegeId: true, approval: true } } } });
  if (!o) return { ok: false as const, o: null };
  if (auth.role === 'SUPER_ADMIN') return { ok: true as const, o };
  if (auth.role === 'TPO') {
    const ok = o.collegeId === auth.collegeId || o.targets.some((t) => t.collegeId === auth.collegeId && t.approval === 'VERIFIED');
    return { ok, o };
  }
  if (auth.role === 'RECRUITER') {
    const cid = await recruiterCompanyId(auth.userId);
    return { ok: Boolean(cid && o.companyId === cid), o };
  }
  return { ok: false as const, o };
}
