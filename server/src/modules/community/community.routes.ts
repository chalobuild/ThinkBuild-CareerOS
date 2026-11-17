import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth';
import { validate, vq } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { audit } from '../../utils/audit';
import { forbidden, notFound } from '../../utils/errors';
import { pageMeta, pageQuery, paginate } from '../../utils/pagination';

export const communityRouter = Router();
communityRouter.use(authenticate, requireRole('STUDENT', 'ALUMNI', 'TPO', 'SUPER_ADMIN'));

const scope = (collegeId: string | null): Prisma.BlogPostWhereInput =>
  collegeId ? { OR: [{ collegeId }, { collegeId: null }] } : {};

const listQuery = pageQuery.extend({ kind: z.enum(['BLOG', 'STUDY_MATERIAL', 'JOB_SHARE', 'QUESTION']).optional(), bookmarked: z.enum(['true', 'false']).optional(), tag: z.string().optional() });
communityRouter.get('/posts', validate({ query: listQuery }), asyncHandler(async (req, res) => {
  const { page, pageSize, q, kind, bookmarked, tag } = vq(req, listQuery);
  const where: Prisma.BlogPostWhereInput = {
    AND: [
      scope(req.auth!.collegeId), { status: 'PUBLISHED' },
      ...(kind ? [{ kind }] : []), ...(tag ? [{ tags: { has: tag } }] : []),
      ...(bookmarked === 'true' ? [{ bookmarks: { some: { userId: req.auth!.userId } } }] : []),
      ...(q ? [{ OR: [{ title: { contains: q, mode: 'insensitive' as const } }, { body: { contains: q, mode: 'insensitive' as const } }] }] : []),
    ],
  };
  const [rows, total] = await Promise.all([
    prisma.blogPost.findMany({
      where, ...paginate(page, pageSize), orderBy: { createdAt: 'desc' },
      include: { author: { select: { name: true, role: true } }, _count: { select: { comments: { where: { status: 'PUBLISHED' } } } }, bookmarks: { where: { userId: req.auth!.userId }, select: { userId: true } } },
    }),
    prisma.blogPost.count({ where }),
  ]);
  res.json({ data: rows.map(({ bookmarks, ...p }) => ({ ...p, bookmarked: bookmarks.length > 0 })), meta: pageMeta(page, pageSize, total) });
}));

communityRouter.post('/posts', requireRole('STUDENT', 'ALUMNI', 'TPO'), validate({ body: z.object({ kind: z.enum(['BLOG', 'STUDY_MATERIAL', 'JOB_SHARE', 'QUESTION']).default('BLOG'), title: z.string().trim().min(5).max(150), body: z.string().trim().min(10).max(10000), tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(5).default([]) }) }), asyncHandler(async (req, res) => {
  const post = await prisma.blogPost.create({ data: { ...req.body, authorId: req.auth!.userId, collegeId: req.auth!.collegeId } });
  res.status(201).json({ post });
}));

communityRouter.get('/posts/:id', asyncHandler(async (req, res) => {
  const post = await prisma.blogPost.findFirst({
    where: { id: req.params.id, ...scope(req.auth!.collegeId), ...(req.auth!.role === 'STUDENT' || req.auth!.role === 'ALUMNI' ? { status: 'PUBLISHED' as const } : {}) },
    include: { author: { select: { name: true, role: true } }, comments: { where: { status: 'PUBLISHED' }, orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true, role: true } } } }, bookmarks: { where: { userId: req.auth!.userId } } },
  });
  if (!post) throw notFound('Post not found');
  const { bookmarks, ...rest } = post;
  res.json({ post: { ...rest, bookmarked: bookmarks.length > 0 } });
}));

communityRouter.delete('/posts/:id', asyncHandler(async (req, res) => {
  const p = await prisma.blogPost.findUnique({ where: { id: req.params.id } });
  if (!p) throw notFound();
  const mod = req.auth!.role === 'SUPER_ADMIN' || (req.auth!.role === 'TPO' && p.collegeId === req.auth!.collegeId);
  if (p.authorId !== req.auth!.userId && !mod) throw forbidden();
  await prisma.blogPost.update({ where: { id: p.id }, data: { status: 'REMOVED' } });
  if (mod && p.authorId !== req.auth!.userId) await audit(req, 'post.remove', 'BlogPost', p.id);
  res.json({ ok: true });
}));

communityRouter.post('/posts/:id/comments', validate({ body: z.object({ body: z.string().trim().min(1).max(2000) }) }), asyncHandler(async (req, res) => {
  const p = await prisma.blogPost.findFirst({ where: { id: req.params.id, status: 'PUBLISHED', ...scope(req.auth!.collegeId) } });
  if (!p) throw notFound('Post not found');
  const comment = await prisma.comment.create({ data: { postId: p.id, authorId: req.auth!.userId, body: req.body.body }, include: { author: { select: { name: true, role: true } } } });
  res.status(201).json({ comment });
}));

communityRouter.post('/posts/:id/bookmark', asyncHandler(async (req, res) => {
  const key = { userId_postId: { userId: req.auth!.userId, postId: req.params.id } };
  const existing = await prisma.bookmark.findUnique({ where: key });
  if (existing) { await prisma.bookmark.delete({ where: key }); return res.json({ bookmarked: false }); }
  if (!(await prisma.blogPost.findFirst({ where: { id: req.params.id, ...scope(req.auth!.collegeId) } }))) throw notFound();
  await prisma.bookmark.create({ data: { userId: req.auth!.userId, postId: req.params.id } });
  res.json({ bookmarked: true });
}));

communityRouter.post('/reports', validate({ body: z.object({ postId: z.string().optional(), commentId: z.string().optional(), reason: z.string().trim().min(5).max(500) }).refine((b) => b.postId || b.commentId, 'Choose a post or comment to report') }), asyncHandler(async (req, res) => {
  const r = await prisma.contentReport.create({ data: { ...req.body, reporterId: req.auth!.userId } });
  res.status(201).json({ report: r });
}));

// ── Moderation (TPO within their college, Super Admin everywhere) ──
const modWhere = (req: Express.Request): Prisma.ContentReportWhereInput =>
  req.auth!.role === 'SUPER_ADMIN' ? {} : { OR: [{ post: { collegeId: req.auth!.collegeId } }, { comment: { post: { collegeId: req.auth!.collegeId } } }] };

communityRouter.get('/moderation/reports', requireRole('TPO', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const reports = await prisma.contentReport.findMany({
    where: { status: 'OPEN', ...modWhere(req) }, orderBy: { createdAt: 'desc' }, take: 100,
    include: { reporter: { select: { name: true } }, post: { select: { id: true, title: true, body: true, author: { select: { name: true } } } }, comment: { select: { id: true, body: true, author: { select: { name: true } } } } },
  });
  res.json({ reports });
}));

communityRouter.patch('/moderation/reports/:id', requireRole('TPO', 'SUPER_ADMIN'), validate({ body: z.object({ action: z.enum(['REMOVE', 'DISMISS']) }) }), asyncHandler(async (req, res) => {
  const r = await prisma.contentReport.findFirst({ where: { id: req.params.id, ...modWhere(req) } });
  if (!r) throw notFound();
  if (req.body.action === 'REMOVE') {
    if (r.postId) await prisma.blogPost.update({ where: { id: r.postId }, data: { status: 'REMOVED' } });
    if (r.commentId) await prisma.comment.update({ where: { id: r.commentId }, data: { status: 'REMOVED' } });
  }
  await prisma.contentReport.update({ where: { id: r.id }, data: { status: req.body.action === 'REMOVE' ? 'RESOLVED' : 'DISMISSED' } });
  await audit(req, `moderation.${req.body.action.toLowerCase()}`, 'ContentReport', r.id);
  res.json({ ok: true });
}));
