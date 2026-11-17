import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate, requireRole, tenantId } from '../../middleware/auth';
import { aiLimiter } from '../../middleware/security';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { badRequest, notFound } from '../../utils/errors';
import { aiService } from '../../services/ai/aiService';
import { studentVisibility } from '../opportunities/access';

export const aiRouter = Router();
aiRouter.use(authenticate);

// Lets the UI hide or disable AI surfaces when the model server is offline.
aiRouter.get('/status', asyncHandler(async (_req, res) => {
  res.json({ available: await aiService.isAvailable(), provider: aiService.name });
}));

aiRouter.use(requireRole('STUDENT'), aiLimiter);

async function ctx(userId: string) {
  const s = await prisma.student.findUniqueOrThrow({
    where: { userId },
    include: { skills: { include: { skill: true } }, department: true, resumes: { where: { isPrimary: true }, take: 1 } },
  });
  return { s, skills: s.skills.map((x) => x.skill.name) };
}

async function resumeText(studentId: string, resumeId?: string) {
  const r = resumeId
    ? await prisma.resume.findFirst({ where: { id: resumeId, studentId } })
    : await prisma.resume.findFirst({ where: { studentId }, orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }] });
  if (!r) throw badRequest('Upload a resume first so the assistant has something to review');
  if (!r.textContent) throw badRequest('We could not read text from this resume. Try uploading a text-based PDF or DOCX.');
  return r.textContent;
}

aiRouter.post('/resume-analysis', validate({ body: z.object({ resumeId: z.string().optional(), targetRole: z.string().max(100).optional() }) }), asyncHandler(async (req, res) => {
  const { s } = await ctx(req.auth!.userId);
  res.json(await aiService.analyzeResume(await resumeText(s.id, req.body.resumeId), req.body.targetRole));
}));

aiRouter.post('/jd-match', validate({ body: z.object({ opportunityId: z.string().optional(), jobDescription: z.string().min(30).max(8000).optional(), resumeId: z.string().optional() }) }), asyncHandler(async (req, res) => {
  const { s } = await ctx(req.auth!.userId);
  let jd = req.body.jobDescription as string | undefined;
  if (req.body.opportunityId) {
    const o = await prisma.opportunity.findFirst({ where: { id: req.body.opportunityId, ...studentVisibility(tenantId(req)) } });
    if (!o) throw notFound('Opportunity not found');
    jd = `${o.title} at ${o.companyName}\n${o.description}\nSkills: ${o.skillsRequired.join(', ')}`;
  }
  if (!jd) throw badRequest('Pick an opportunity or paste a job description');
  res.json(await aiService.matchJob(await resumeText(s.id, req.body.resumeId), jd));
}));

aiRouter.post('/skill-gap', validate({ body: z.object({ targetRole: z.string().min(2).max(100) }) }), asyncHandler(async (req, res) => {
  const { skills } = await ctx(req.auth!.userId);
  res.json(await aiService.skillGap(skills, req.body.targetRole));
}));

aiRouter.post('/career-guidance', validate({ body: z.object({ interests: z.string().max(500).optional() }) }), asyncHandler(async (req, res) => {
  const { s, skills } = await ctx(req.auth!.userId);
  res.json(await aiService.careerGuidance({ skills, interests: req.body.interests, department: s.department?.name, cgpa: s.cgpa ? Number(s.cgpa) : null }));
}));

aiRouter.post('/interview-prep', validate({ body: z.object({ role: z.string().min(2).max(100), level: z.enum(['Intern', 'Fresher', 'Junior']).default('Fresher') }) }), asyncHandler(async (req, res) => {
  const { skills } = await ctx(req.auth!.userId);
  res.json(await aiService.interviewPrep(req.body.role, req.body.level, skills));
}));

aiRouter.post('/job-recommendations', asyncHandler(async (req, res) => {
  const { s, skills } = await ctx(req.auth!.userId);
  const jobs = await prisma.opportunity.findMany({
    where: { ...studentVisibility(s.collegeId), OR: [{ deadline: null }, { deadline: { gte: new Date() } }] },
    select: { id: true, title: true, companyName: true, skillsRequired: true }, take: 25, orderBy: { createdAt: 'desc' },
  });
  if (!jobs.length) return res.json({ ranked: [], jobs: [] });
  const out = await aiService.jobRecommendations(skills, jobs);
  const byId = new Map(jobs.map((j) => [j.id, j]));
  res.json({ ranked: out.ranked.filter((r) => byId.has(r.id)).map((r) => ({ ...r, job: byId.get(r.id) })) });
}));

aiRouter.post('/chat', validate({ body: z.object({ messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(2000) })).min(1).max(20) }) }), asyncHandler(async (req, res) => {
  const { s, skills } = await ctx(req.auth!.userId);
  const context = `Department: ${s.department?.name ?? 'n/a'}; CGPA: ${s.cgpa ?? 'n/a'}; Graduation: ${s.graduationYear}; Skills: ${skills.join(', ') || 'none'}`;
  res.json({ reply: await aiService.assistant(req.body.messages, context) });
}));
