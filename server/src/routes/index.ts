import { Router } from 'express';
import { adminRouter } from '../modules/admin/admin.routes';
import { aiRouter } from '../modules/ai/ai.routes';
import { alumniRouter } from '../modules/alumni/alumni.routes';
import { analyticsRouter } from '../modules/analytics/analytics.routes';
import { announcementRouter, resourceRouter } from '../modules/announcements/announcements.routes';
import { applicationRouter } from '../modules/applications/applications.routes';
import { authRouter } from '../modules/auth/auth.routes';
import { communityRouter } from '../modules/community/community.routes';
import { eventRouter } from '../modules/events/events.routes';
import { driveRouter } from '../modules/drives/drives.routes';
import { notificationRouter } from '../modules/notifications/notifications.routes';
import { opportunityRouter } from '../modules/opportunities/opportunities.routes';
import { publicRouter } from '../modules/public/public.routes';
import { recruiterRouter } from '../modules/recruiter/recruiter.routes';
import { resumeFileRouter, studentRouter } from '../modules/students/students.routes';
import { tpoRouter } from '../modules/tpo/tpo.routes';

export const api = Router();

api.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
api.use('/auth', authRouter);
api.use('/public', publicRouter);
api.use('/admin', adminRouter);
api.use('/tpo', tpoRouter);
api.use('/analytics', analyticsRouter);
api.use('/students', studentRouter);
api.use('/resumes', resumeFileRouter);
api.use('/recruiter', recruiterRouter);
api.use('/alumni', alumniRouter);
api.use('/opportunities', opportunityRouter);
api.use('/', applicationRouter); // /opportunities/:id/apply, /applications/*
api.use('/drives', driveRouter);
api.use('/announcements', announcementRouter);
api.use('/resources', resourceRouter);
api.use('/events', eventRouter);
api.use('/community', communityRouter);
api.use('/notifications', notificationRouter);
api.use('/ai', aiRouter);
