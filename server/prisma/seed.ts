/* Seeds a demo workspace. Run: npm run seed. Safe to re-run (upserts). */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const PASSWORD = process.env.SEED_PASSWORD || 'Careeros@123';

async function user(data: { email: string; name: string; role: 'SUPER_ADMIN' | 'TPO' | 'STUDENT' | 'RECRUITER' | 'ALUMNI'; collegeId?: string; status?: 'ACTIVE' | 'PENDING' }) {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  return prisma.user.upsert({ where: { email: data.email }, update: {}, create: { ...data, passwordHash, status: data.status ?? 'ACTIVE' } });
}

async function main() {
  const plans = await Promise.all([
    prisma.subscriptionPlan.upsert({ where: { name: 'Starter' }, update: {}, create: { name: 'Starter', priceInr: 49000, interval: 'YEARLY', maxStudents: 500, features: ['Placement drives', 'Basic analytics', 'Email support'] } }),
    prisma.subscriptionPlan.upsert({ where: { name: 'Campus' }, update: {}, create: { name: 'Campus', priceInr: 129000, interval: 'YEARLY', maxStudents: 3000, features: ['Everything in Starter', 'AI assistant', 'Alumni network', 'Advanced analytics'] } }),
    prisma.subscriptionPlan.upsert({ where: { name: 'University' }, update: {}, create: { name: 'University', priceInr: 349000, interval: 'YEARLY', maxStudents: 20000, features: ['Everything in Campus', 'Multi-campus', 'Priority support'] } }),
  ]);

  await user({ email: 'admin@careeros.dev', name: 'Platform Admin', role: 'SUPER_ADMIN' });

  const college = await prisma.college.upsert({
    where: { code: 'demo-iet' }, update: {},
    create: { name: 'Demo Institute of Engineering & Technology', code: 'demo-iet', city: 'Pune', state: 'Maharashtra', status: 'VERIFIED' },
  });
  const deps = await Promise.all(
    [['Computer Engineering', 'CE'], ['Information Technology', 'IT'], ['Electronics & Telecom', 'ENTC'], ['Mechanical Engineering', 'ME']].map(([name, code]) =>
      prisma.department.upsert({ where: { collegeId_code: { collegeId: college.id, code } }, update: {}, create: { collegeId: college.id, name, code } }),
    ),
  );
  await prisma.subscription.upsert({ where: { collegeId: college.id }, update: {}, create: { collegeId: college.id, planId: plans[1].id, status: 'ACTIVE', endsAt: new Date(Date.now() + 365 * 86_400_000) } });

  const tpo = await user({ email: 'tpo@demo-iet.edu', name: 'Meera Kulkarni', role: 'TPO', collegeId: college.id });
  await prisma.tPOProfile.upsert({ where: { userId: tpo.id }, update: {}, create: { userId: tpo.id, collegeId: college.id, designation: 'Head, Training & Placement' } });

  // Students
  const names = ['Aarav Patil', 'Isha Deshmukh', 'Rohan Joshi', 'Sneha Kulkarni', 'Vikram More', 'Ananya Shinde', 'Kabir Shah', 'Neha Pawar', 'Aditya Rao', 'Pooja Nair'];
  const skillPool = ['React', 'Node.js', 'Python', 'SQL', 'Java', 'Docker', 'TypeScript', 'Machine Learning', 'AWS', 'Data Structures'];
  const students = [];
  for (const [i, name] of names.entries()) {
    const u = await user({ email: `student${i + 1}@demo-iet.edu`, name, role: 'STUDENT', collegeId: college.id });
    const s = await prisma.student.upsert({
      where: { userId: u.id }, update: {},
      create: {
        userId: u.id, collegeId: college.id, departmentId: deps[i % deps.length].id, enrollmentNo: `DIET2${String(i + 1).padStart(3, '0')}`,
        graduationYear: 2027, cgpa: 6.5 + ((i * 37) % 30) / 10, backlogs: i % 4 === 0 ? 1 : 0, verification: 'VERIFIED',
      },
    });
    students.push(s);
    for (const sk of [skillPool[i % 10], skillPool[(i + 3) % 10], skillPool[(i + 5) % 10]]) {
      const skill = await prisma.skill.upsert({ where: { name: sk }, update: {}, create: { name: sk } });
      await prisma.studentSkill.upsert({ where: { studentId_skillId: { studentId: s.id, skillId: skill.id } }, update: {}, create: { studentId: s.id, skillId: skill.id, level: 3 + (i % 3) } });
    }
  }
  // A few placement outcomes so analytics aren't empty.
  const placed: [number, string, number][] = [[0, 'Infosys', 6.5], [1, 'Persistent Systems', 8.2], [2, 'Thoughtworks', 14], [5, 'Amazon', 32]];
  for (const [idx, company, lpa] of placed) {
    await prisma.student.update({ where: { id: students[idx].id }, data: { placementStatus: 'PLACED', placedCompany: company, placedPackageLpa: lpa } });
  }

  // Recruiter + company
  const rec = await user({ email: 'recruiter@acme.dev', name: 'Rahul Menon', role: 'RECRUITER' });
  const company = (await prisma.company.findFirst({ where: { name: 'Acme Technologies' } })) ?? (await prisma.company.create({ data: { name: 'Acme Technologies', website: 'https://acme.example', industry: 'Software', size: '1000-5000', verification: 'VERIFIED' } }));
  await prisma.recruiterProfile.upsert({ where: { userId: rec.id }, update: {}, create: { userId: rec.id, companyId: company.id, designation: 'Campus Hiring Lead' } });

  // Opportunities
  if ((await prisma.opportunity.count({ where: { collegeId: college.id } })) === 0) {
    const deadline = new Date(Date.now() + 14 * 86_400_000);
    const onCampus = await prisma.opportunity.create({
      data: {
        type: 'JOB', mode: 'ON_CAMPUS', title: 'Software Engineer Trainee', companyName: 'Acme Technologies', companyId: company.id, createdById: rec.id,
        description: 'Join the platform team building scalable services. Training provided; strong fundamentals in data structures and one backend language expected.',
        location: 'Pune', workMode: hybrid(), ctcMinLpa: 6, ctcMaxLpa: 8, deadline, skillsRequired: ['Java', 'SQL', 'Data Structures'],
        minCgpa: 7, maxBacklogs: 0, eligibleGradYears: [2027], eligibleDepartmentIds: deps.slice(0, 2).map((d) => d.id), status: 'PUBLISHED',
        targets: { create: [{ collegeId: college.id, approval: 'VERIFIED' }] },
      },
    });
    await prisma.placementDrive.create({ data: { collegeId: college.id, opportunityId: onCampus.id, companyName: 'Acme Technologies', title: 'Acme campus drive', venue: 'Seminar Hall A', scheduledAt: new Date(Date.now() + 10 * 86_400_000), rounds: ['Online test', 'Technical interview', 'HR'] } });
    await prisma.opportunity.create({
      data: {
        type: 'INTERNSHIP', mode: 'ON_CAMPUS', title: 'Frontend Developer Intern', companyName: 'PixelForge Studio', createdById: tpo.id, collegeId: college.id,
        description: 'Six-month internship building React interfaces for design-led products. Portfolio or GitHub required.', stipendMonthly: 25000, location: 'Remote', workMode: 'REMOTE',
        deadline, skillsRequired: ['React', 'TypeScript'], minCgpa: 6.5, status: 'PUBLISHED',
      },
    });
    await prisma.opportunity.create({
      data: {
        type: 'JOB', mode: 'OFF_CAMPUS', title: 'Associate Data Analyst', companyName: 'Northwind Analytics', createdById: tpo.id, collegeId: college.id, applyUrl: 'https://example.com/careers/data-analyst',
        description: 'Analyse product usage data and build dashboards for leadership. SQL and Python required.', location: 'Bengaluru', ctcMinLpa: 5, ctcMaxLpa: 7, deadline, skillsRequired: ['SQL', 'Python'], status: 'PUBLISHED',
      },
    });
    await prisma.application.create({ data: { opportunityId: onCampus.id, studentId: students[3].id, collegeId: college.id, status: 'SHORTLISTED' } }).catch(() => undefined);
  }

  // Alumni
  const al = await user({ email: 'alumni@demo-iet.edu', name: 'Siddharth Iyer', role: 'ALUMNI', collegeId: college.id });
  await prisma.alumniProfile.upsert({
    where: { userId: al.id }, update: {},
    create: { userId: al.id, collegeId: college.id, graduationYear: 2018, department: 'Computer Engineering', currentCompany: 'Google', designation: 'Senior Software Engineer', experienceYears: 7, skills: ['Distributed Systems', 'Go', 'System Design'], bio: 'Happy to review resumes and mock interviews.', openToMentoring: true, verification: 'VERIFIED' },
  });

  await prisma.announcement.create({ data: { collegeId: college.id, authorId: tpo.id, title: 'Placement season kicks off next week', body: 'Keep your resumes updated and profiles verified. Drives open for students with a verified profile.', pinned: true } }).catch(() => undefined);
  await prisma.resource.create({ data: { collegeId: college.id, authorId: tpo.id, title: 'Aptitude practice set', url: 'https://example.com/aptitude', category: 'Aptitude', description: 'Quantitative and logical reasoning problems' } }).catch(() => undefined);

  if ((await prisma.event.count({ where: { collegeId: college.id } })) === 0) {
    await prisma.event.create({ data: { collegeId: college.id, authorId: al.id, title: 'Alumni talk: Cracking system design interviews', description: 'A one-hour session with Q&A on preparing for backend and system design rounds.', startsAt: new Date(Date.now() + 7 * 86_400_000), venue: 'Auditorium' } });
  }
  const sub = await prisma.subscription.findUniqueOrThrow({ where: { collegeId: college.id } });
  if ((await prisma.payment.count({ where: { subscriptionId: sub.id } })) === 0) {
    await prisma.payment.create({ data: { subscriptionId: sub.id, amountInr: 129000, status: 'PAID', reference: 'SEED-INV-001', paidAt: new Date() } });
  }

  console.log('\nSeed complete. Sign in with password:', PASSWORD);
  console.log(' Super Admin : admin@careeros.dev');
  console.log(' TPO         : tpo@demo-iet.edu');
  console.log(' Student     : student1@demo-iet.edu … student10@demo-iet.edu');
  console.log(' Recruiter   : recruiter@acme.dev');
  console.log(' Alumni      : alumni@demo-iet.edu');
}

function hybrid() { return 'HYBRID' as const; }

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
