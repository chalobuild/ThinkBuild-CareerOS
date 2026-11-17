import { Router } from 'express';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { cache } from '../../services/cache';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate, requireRole('TPO'));

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r2 = (n: number) => Math.round(n * 100) / 100;

analyticsRouter.get('/tpo', asyncHandler(async (req, res) => {
  const cid = tenantId(req);
  res.json(await cache.wrap(`analytics:tpo:${cid}`, 20, () => compute(cid)));
}));

async function compute(cid: string) {
  const [students, departments, appStatus, openOpps, upcomingDrives, pendingVerifications, pendingOpps, pendingTargets] = await Promise.all([
    prisma.student.findMany({ where: { collegeId: cid }, select: { departmentId: true, placementStatus: true, placedPackageLpa: true, graduationYear: true } }),
    prisma.department.findMany({ where: { collegeId: cid }, select: { id: true, name: true } }),
    prisma.application.groupBy({ by: ['status'], where: { collegeId: cid }, _count: true }),
    prisma.opportunity.count({ where: { status: 'PUBLISHED', OR: [{ collegeId: cid }, { targets: { some: { collegeId: cid, approval: 'VERIFIED' } } }] } }),
    prisma.placementDrive.count({ where: { collegeId: cid, scheduledAt: { gte: new Date() }, status: 'SCHEDULED' } }),
    prisma.student.count({ where: { collegeId: cid, verification: 'PENDING' } }),
    prisma.opportunity.count({ where: { collegeId: cid, status: 'PENDING_VERIFICATION' } }),
    prisma.opportunityTarget.count({ where: { collegeId: cid, approval: 'PENDING' } }),
  ]);

  const total = students.length;
  const placed = students.filter((s) => s.placementStatus === 'PLACED');
  const eligibleBase = students.filter((s) => s.placementStatus !== 'OPTED_OUT').length;
  const packages = placed.map((s) => Number(s.placedPackageLpa)).filter((n) => n > 0);

  const byDept = departments.map((d) => {
    const ds = students.filter((s) => s.departmentId === d.id);
    const dp = ds.filter((s) => s.placementStatus === 'PLACED');
    const pk = dp.map((s) => Number(s.placedPackageLpa)).filter((n) => n > 0);
    return {
      department: d.name, students: ds.length, placed: dp.length,
      placementPercent: ds.length ? r2((dp.length / ds.length) * 100) : 0,
      avgPackageLpa: pk.length ? r2(pk.reduce((a, b) => a + b, 0) / pk.length) : 0,
      highestPackageLpa: pk.length ? Math.max(...pk) : 0,
    };
  });

  return {
    totals: { students: total, placed: placed.length, unplaced: students.filter((s) => s.placementStatus === 'UNPLACED').length, optedOut: total - eligibleBase },
    placementPercent: eligibleBase ? r2((placed.length / eligibleBase) * 100) : 0,
    packages: { highestLpa: packages.length ? Math.max(...packages) : 0, averageLpa: packages.length ? r2(packages.reduce((a, b) => a + b, 0) / packages.length) : 0, medianLpa: r2(median(packages)) },
    byDepartment: byDept,
    applicationFunnel: appStatus.map((a) => ({ status: a.status, count: a._count })),
    openOpportunities: openOpps,
    upcomingDrives,
    actionNeeded: { studentVerifications: pendingVerifications, offCampusLinks: pendingOpps, recruiterRequests: pendingTargets },
  };
}
