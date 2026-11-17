import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeUser, cookieFor, prisma, prismaMock } from './helpers';

vi.mock('../src/config/db', () => ({ prisma }));
import { createApp } from '../src/app';

const app = createApp();
const H = { 'X-Requested-With': 'careeros' };

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.systemSetting.findMany.mockResolvedValue([]);
});

describe('platform basics', () => {
  it('serves health without auth', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.headers['x-content-type-options']).toBe('nosniff'); // helmet
  });
  it('returns JSON 404 for unknown routes', async () => {
    const r = await request(app).get('/nope');
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('NOT_FOUND');
  });
});

describe('CSRF guard', () => {
  it('rejects state-changing requests without the custom header', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/CSRF/);
  });
  it('lets GETs through', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200);
  });
});

describe('validation', () => {
  it('returns per-field 422 errors', async () => {
    const r = await request(app).post('/api/auth/login').set(H).send({ email: 'not-an-email', password: '' });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.email).toBeDefined();
    expect(r.body.error.fields.password).toBeDefined();
  });
  it('rejects weak passwords at registration', async () => {
    const r = await request(app).post('/api/auth/register/recruiter').set(H).send({ name: 'Rahul', email: 'r@acme.co', password: 'short', companyName: 'Acme' });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.password).toBeDefined();
  });
});

describe('authentication', () => {
  it('requires a session', async () => {
    expect((await request(app).get('/api/students/me')).status).toBe(401);
  });
  it('rejects a tampered token', async () => {
    const r = await request(app).get('/api/students/me').set('Cookie', 'access_token=abc.def.ghi');
    expect(r.status).toBe(401);
  });
  it('uses the same message for unknown email and wrong password', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const r = await request(app).post('/api/auth/login').set(H).send({ email: 'ghost@x.co', password: 'Whatever1' });
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('Email or password is incorrect');
  });
  it('blocks suspended users immediately even with a valid token', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...activeUser('STUDENT'), status: 'SUSPENDED' });
    const r = await request(app).get('/api/students/me').set('Cookie', cookieFor('STUDENT'));
    expect(r.status).toBe(403);
  });
  it('blocks users of a suspended college', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ ...activeUser('TPO'), college: { status: 'SUSPENDED' } });
    const r = await request(app).get('/api/tpo/students').set('Cookie', cookieFor('TPO'));
    expect(r.status).toBe(403);
  });
});

describe('role-based access control', () => {
  it.each([
    ['STUDENT', '/api/admin/stats'],
    ['TPO', '/api/admin/colleges'],
    ['RECRUITER', '/api/tpo/students'],
    ['ALUMNI', '/api/analytics/tpo'],
    ['STUDENT', '/api/tpo/students'],
    ['TPO', '/api/ai/chat'],
    ['RECRUITER', '/api/students/me'],
  ])('%s cannot reach %s', async (role, path) => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser(role, role === 'RECRUITER' ? null : 'college-a'));
    const r = await request(app).get(path).set('Cookie', cookieFor(role as never));
    expect(r.status).toBe(403);
  });
});

describe('tenant isolation', () => {
  it('scopes TPO student listing to the TPO\'s own college, ignoring any client-supplied collegeId', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('TPO', 'college-a'));
    prismaMock.student.findMany.mockResolvedValue([]);
    prismaMock.student.count.mockResolvedValue(0);
    const r = await request(app).get('/api/tpo/students?collegeId=college-b').set('Cookie', cookieFor('TPO', 'college-a'));
    expect(r.status).toBe(200);
    expect(prismaMock.student.findMany.mock.calls[0][0].where.collegeId).toBe('college-a');
  });
  it('scopes applicant review to the TPO\'s college', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('TPO', 'college-a'));
    prismaMock.opportunity.findUnique.mockResolvedValue({ id: 'o1', collegeId: 'college-a', targets: [] });
    prismaMock.application.findMany.mockResolvedValue([]);
    prismaMock.application.count.mockResolvedValue(0);
    const r = await request(app).get('/api/opportunities/o1/applications').set('Cookie', cookieFor('TPO', 'college-a'));
    expect(r.status).toBe(200);
    expect(prismaMock.application.findMany.mock.calls[0][0].where.collegeId).toBe('college-a');
  });
  it('hides another college\'s opportunity from a TPO', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('TPO', 'college-a'));
    prismaMock.opportunity.findUnique.mockResolvedValue({ id: 'o2', collegeId: 'college-b', targets: [] });
    const r = await request(app).get('/api/opportunities/o2/applications').set('Cookie', cookieFor('TPO', 'college-a'));
    expect(r.status).toBe(404);
  });
  it('restricts a student\'s opportunity feed to their college, approved targets and public off-campus', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('STUDENT', 'college-a'));
    prismaMock.student.findUniqueOrThrow.mockResolvedValue({ id: 's1', collegeId: 'college-a', cgpa: 8, backlogs: 0, departmentId: 'd1', graduationYear: 2027 });
    prismaMock.opportunity.findMany.mockResolvedValue([]);
    prismaMock.opportunity.count.mockResolvedValue(0);
    const r = await request(app).get('/api/opportunities').set('Cookie', cookieFor('STUDENT', 'college-a'));
    expect(r.status).toBe(200);
    const where = JSON.stringify(prismaMock.opportunity.findMany.mock.calls[0][0].where);
    expect(where).toContain('"collegeId":"college-a"');
    expect(where).toContain('"approval":"VERIFIED"');
    expect(where).toContain('"status":"PUBLISHED"');
  });
});

describe('applications', () => {
  it('refuses on-campus applications from unverified students', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('STUDENT', 'college-a'));
    prismaMock.student.findUniqueOrThrow.mockResolvedValue({ id: 's1', collegeId: 'college-a', verification: 'PENDING', cgpa: 9, backlogs: 0, graduationYear: 2027 });
    prismaMock.opportunity.findFirst.mockResolvedValue({ id: 'o1', mode: 'ON_CAMPUS', deadline: null, eligibleDepartmentIds: [], eligibleGradYears: [] });
    const r = await request(app).post('/api/opportunities/o1/apply').set(H).set('Cookie', cookieFor('STUDENT', 'college-a')).send({});
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/verify/i);
  });
  it('refuses ineligible students with the reason', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('STUDENT', 'college-a'));
    prismaMock.student.findUniqueOrThrow.mockResolvedValue({ id: 's1', collegeId: 'college-a', verification: 'VERIFIED', placementStatus: 'UNPLACED', cgpa: 6, backlogs: 0, graduationYear: 2027, departmentId: 'd1' });
    prismaMock.opportunity.findFirst.mockResolvedValue({ id: 'o1', mode: 'ON_CAMPUS', deadline: null, minCgpa: 8, maxBacklogs: null, eligibleDepartmentIds: [], eligibleGradYears: [] });
    const r = await request(app).post('/api/opportunities/o1/apply').set(H).set('Cookie', cookieFor('STUDENT', 'college-a')).send({});
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/CGPA/);
  });
  it('refuses applications after the deadline', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('STUDENT', 'college-a'));
    prismaMock.student.findUniqueOrThrow.mockResolvedValue({ id: 's1', collegeId: 'college-a', verification: 'VERIFIED' });
    prismaMock.opportunity.findFirst.mockResolvedValue({ id: 'o1', mode: 'OFF_CAMPUS', deadline: new Date(Date.now() - 1000) });
    const r = await request(app).post('/api/opportunities/o1/apply').set(H).set('Cookie', cookieFor('STUDENT', 'college-a')).send({});
    expect(r.status).toBe(400);
  });
});

describe('uploads', () => {
  it('rejects files whose content is not PDF/DOCX regardless of extension', async () => {
    prismaMock.user.findUnique.mockResolvedValue(activeUser('STUDENT', 'college-a'));
    prismaMock.student.findUnique.mockResolvedValue({ id: 's1', userId: 'user-STUDENT', collegeId: 'college-a' });
    const r = await request(app).post('/api/students/me/resumes').set(H).set('Cookie', cookieFor('STUDENT', 'college-a')).attach('file', Buffer.from('MZ\x90 this is an exe'), 'resume.pdf');
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/PDF and DOCX/);
  });
});
