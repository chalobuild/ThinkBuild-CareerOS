import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { sql, type Kysely } from "kysely";
import { config } from "../app/config/config";
import { platformDb } from "../app/config/database";
import type { TenantDatabase } from "../app/database/tenant";
import { getTenantDb } from "../app/database/tenantDb.helper";
import { computeEmailHmac, normalizeEmail } from "../app/utils/computeHmac.helper";

const TARGET_EMAIL = process.env.SEED_EMAIL ?? "atharvabholework@gmail.com";
const TARGET_PASSWORD = process.env.SEED_PASSWORD ?? "CareerOS@2026";

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function hasTable(db: Kysely<TenantDatabase>, tableName: string): Promise<boolean> {
  const res = await sql<{ exists: boolean }>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = ${tableName}
    ) AS exists
  `.execute(db);
  return Boolean(res.rows[0]?.exists);
}

async function ensurePlatformIdentity(input: {
  email: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
}) {
  const email = normalizeEmail(input.email);
  const hmac = computeEmailHmac(email);

  const existing = await platformDb
    .selectFrom("identity_identifiers")
    .select(["identity_id"])
    .where("identifier_type", "=", "email")
    .where("lookup_hmac", "=", hmac)
    .where("revoked_at", "is", null)
    .executeTakeFirst();

  if (existing) {
    return existing.identity_id;
  }

  return platformDb.transaction().execute(async (trx) => {
    const identity = await trx
      .insertInto("identities")
      .values({
        first_name: input.firstName,
        last_name: input.lastName,
        avatar_url: "",
        status: "active",
      })
      .returning(["id"])
      .executeTakeFirstOrThrow();

    await trx
      .insertInto("identity_identifiers")
      .values({
        identity_id: identity.id,
        identifier_type: "email",
        lookup_hmac: hmac,
        is_primary: true,
        verified_at: new Date(),
      })
      .execute();

    await trx
      .insertInto("identity_credentials")
      .values({
        identity_id: identity.id,
        credential_type: "password",
        credential_hash: input.passwordHash,
        algorithm: "bcrypt",
      })
      .execute();

    return identity.id;
  });
}

async function ensureTenantUser(input: {
  collegeId: string;
  identityId: string;
  displayName: string;
  email: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const existingUser = await db
    .selectFrom("users")
    .select(["id"])
    .where("identity_id", "=", input.identityId)
    .executeTakeFirst();

  const tenantUserId =
    existingUser?.id ??
    (
      await db
        .insertInto("users")
        .values({
          identity_id: input.identityId,
          display_name: input.displayName,
          institutional_email: input.email,
          status: "active",
          joined_at: new Date(),
        })
        .returning(["id"])
        .executeTakeFirstOrThrow()
    ).id;

  const existingMembership = await platformDb
    .selectFrom("identity_tenants")
    .select(["id"])
    .where("identity_id", "=", input.identityId)
    .where("college_id", "=", input.collegeId)
    .executeTakeFirst();

  if (!existingMembership) {
    await platformDb
      .insertInto("identity_tenants")
      .values({
        identity_id: input.identityId,
        college_id: input.collegeId,
        tenant_user_id: tenantUserId,
        status: "active",
        joined_at: new Date(),
      })
      .execute();
  }

  return tenantUserId;
}

async function main() {
  console.info(`Seeding mobile E2E data for ${TARGET_EMAIL}...`);

  // 1. Locate a ready college database (prefer SITRC or SEED_COLLEGE_ID)
  let collegeQuery = platformDb
    .selectFrom("colleges as c")
    .innerJoin("college_databases as cd", "cd.college_id", "c.id")
    .select(["c.id", "c.name", "c.college_code", "c.slug"])
    .where("cd.status", "=", "ready")
    .where("c.deleted_at", "is", null);

  if (process.env.SEED_COLLEGE_ID) {
    collegeQuery = collegeQuery.where("c.id", "=", process.env.SEED_COLLEGE_ID);
  }

  const colleges = await collegeQuery.execute();
  const college =
    colleges.find((c) => c.college_code.toLowerCase() === "sitrc") ?? colleges[0];

  if (!college) {
    throw new Error(
      "No ready college database found in platformDb. Onboard/provision a college tenant DB first (or set SEED_COLLEGE_ID)."
    );
  }

  console.info(`Using college: ${college.name} (${college.college_code}, id=${college.id})`);

  // 2. Ensure Google OIDC + personal Google SSO policy for local testing
  let googleProvider = await platformDb
    .selectFrom("auth_providers")
    .select(["id"])
    .where("college_id", "=", college.id)
    .where("provider_code", "=", "google")
    .where("status", "=", "active")
    .executeTakeFirst();

  if (!googleProvider && config.GOOGLE_CLIENT_ID) {
    googleProvider = await platformDb
      .insertInto("auth_providers")
      .values({
        college_id: college.id,
        provider_code: "google",
        provider_type: "oidc",
        issuer: "https://accounts.google.com",
        client_id: config.GOOGLE_CLIENT_ID,
        client_secret_ref: config.GOOGLE_CLIENT_SECRET ? "env:GOOGLE_CLIENT_SECRET" : null,
        status: "active",
      })
      .returning(["id"])
      .executeTakeFirstOrThrow();
  }

  if (googleProvider) {
    const existingPolicy = await platformDb
      .selectFrom("college_sso_policies")
      .select(["id"])
      .where("college_id", "=", college.id)
      .where("provider_id", "=", googleProvider.id)
      .executeTakeFirst();

    if (!existingPolicy) {
      await platformDb
        .insertInto("college_sso_policies")
        .values({
          college_id: college.id,
          provider_id: googleProvider.id,
          allow_personal_google: true,
          require_workspace: false,
          allow_jit_registration: true,
          require_mfa: false,
          status: "active",
        })
        .execute();
    }
  }

  const passwordHash = await bcrypt.hash(TARGET_PASSWORD, 10);
  const db = await getTenantDb(college.id);

  // 3. Ensure Student (Atharva Bhole)
  const studentIdentityId = await ensurePlatformIdentity({
    email: TARGET_EMAIL,
    firstName: "Atharva",
    lastName: "Bhole",
    passwordHash,
  });

  const studentUserId = await ensureTenantUser({
    collegeId: college.id,
    identityId: studentIdentityId,
    displayName: "Atharva Bhole",
    email: normalizeEmail(TARGET_EMAIL),
  });

  let studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", studentUserId)
    .executeTakeFirst();

  if (!studentProfile) {
    studentProfile = await db
      .insertInto("student_profiles")
      .values({
        user_id: studentUserId,
        enrollment_number: "SITRC2021CS042",
        degree: "B.E. Computer Engineering",
        graduation_year: 2025,
        headline: "Final-year CS · Backend & Cloud",
        bio: "Building scalable distributed systems and cloud-native apps.",
        status: "active",
      })
      .returning(["id"])
      .executeTakeFirstOrThrow();
  }

  // 4. Readiness scores (2 snapshots for +4% weekly delta)
  if (await hasTable(db, "student_readiness_scores")) {
    const existingScores = await db
      .selectFrom("student_readiness_scores")
      .select(["id"])
      .where("student_id", "=", studentProfile.id)
      .execute();

    if (existingScores.length === 0) {
      await db
        .insertInto("student_readiness_scores")
        .values([
          {
            student_id: studentProfile.id,
            score: "74.00",
            scoring_version: "v1",
            components: JSON.stringify({
              atsQuality: 82,
              verifiedSkills: 70,
              academicsAndProjects: 80,
              interviewCompetency: 64,
              profileMatch: 72,
            }),
            evaluated_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          },
          {
            student_id: studentProfile.id,
            score: "78.00",
            scoring_version: "v1",
            components: JSON.stringify({
              atsQuality: 86,
              verifiedSkills: 73,
              academicsAndProjects: 81,
              interviewCompetency: 68,
              profileMatch: 75,
            }),
            evaluated_at: new Date(),
          },
        ])
        .execute();
    }
  } else {
    console.warn("Skipping student_readiness_scores (table not migrated in tenant DB yet)");
  }

  // 5. Skills & Student Skills
  if ((await hasTable(db, "skills")) && (await hasTable(db, "student_skills"))) {
    const seedSkills = [
      { name: "React", category: "Frontend", verified: true },
      { name: "TypeScript", category: "Languages", verified: true },
      { name: "Node.js", category: "Backend", verified: true },
      { name: "Java", category: "Languages", verified: true },
      { name: "AWS", category: "Cloud", verified: true },
      { name: "Docker", category: "DevOps", verified: false },
      { name: "Kubernetes", category: "DevOps", verified: false },
    ];

    for (const s of seedSkills) {
      const norm = s.name.toLowerCase();
      let skillRow = await db
        .selectFrom("skills")
        .select(["id"])
        .where("normalized_name", "=", norm)
        .executeTakeFirst();

      if (!skillRow) {
        skillRow = await db
          .insertInto("skills")
          .values({
            name: s.name,
            normalized_name: norm,
            category: s.category,
            status: "active",
          })
          .returning(["id"])
          .executeTakeFirstOrThrow();
      }

      const existingStudentSkill = await db
        .selectFrom("student_skills")
        .select(["id"])
        .where("student_id", "=", studentProfile.id)
        .where("skill_id", "=", skillRow.id)
        .executeTakeFirst();

      if (!existingStudentSkill) {
        await db
          .insertInto("student_skills")
          .values({
            student_id: studentProfile.id,
            skill_id: skillRow.id,
            proficiency: s.verified ? "advanced" : "beginner",
            verification_status: s.verified ? "verified" : "unverified",
          })
          .execute();
      }
    }
  } else {
    console.warn("Skipping skills / student_skills (tables not migrated in tenant DB yet)");
  }

  // 6. Academic Records
  if (await hasTable(db, "student_academic_records")) {
    const existingAcademics = await db
      .selectFrom("student_academic_records")
      .select(["id"])
      .where("student_id", "=", studentProfile.id)
      .executeTakeFirst();

    if (!existingAcademics) {
      await db
        .insertInto("student_academic_records")
        .values([
          {
            student_id: studentProfile.id,
            academic_period: "Semester 6",
            institution_name: college.name,
            record_type: "semester_sgpa",
            metric_name: "SGPA",
            metric_value: "8.85",
            max_value: "10.00",
            verification_status: "verified",
          },
          {
            student_id: studentProfile.id,
            academic_period: "Cumulative",
            institution_name: college.name,
            record_type: "cgpa",
            metric_name: "CGPA",
            metric_value: "8.94",
            max_value: "10.00",
            verification_status: "verified",
          },
        ])
        .execute();
    }
  } else {
    console.warn("Skipping student_academic_records (table not migrated in tenant DB yet)");
  }

  // 7. Pending Assessment (Docker & Kubernetes)
  if ((await hasTable(db, "assessments")) && (await hasTable(db, "student_assessments"))) {
    const existingAssessment = await db
      .selectFrom("assessments")
      .select(["id"])
      .where("title", "=", "Docker and Kubernetes assessment")
      .executeTakeFirst();

    if (!existingAssessment) {
      const assessment = await db
        .insertInto("assessments")
        .values({
          title: "Docker and Kubernetes assessment",
          description: "Adaptive technical quiz covering containers, pods, and deployments",
          assessment_type: "adaptive technical quiz",
          status: "active",
          configuration: JSON.stringify({ duration_minutes: 15 }),
        })
        .returning(["id"])
        .executeTakeFirstOrThrow();

      await db
        .insertInto("student_assessments")
        .values({
          student_id: studentProfile.id,
          assessment_id: assessment.id,
          attempt_number: 1,
          status: "assigned",
        })
        .execute();
    }
  } else {
    console.warn("Skipping assessments (tables not migrated in tenant DB yet)");
  }

  // 8. Jobs (On-campus & Off-campus)
  if (await hasTable(db, "job_descriptions")) {
    const seedJobs = [
      {
        title: "Software Engineer Intern",
        company: "Google",
        sourceType: "on_campus",
        status: "active",
        reqs: {
          category: "Internships",
          location: "Bengaluru",
          compensation: "₹80,000/mo",
          requiredSkills: ["java", "react", "typescript", "docker"],
        },
      },
      {
        title: "Software Development Engineer",
        company: "Amazon",
        sourceType: "on_campus",
        status: "active",
        reqs: {
          category: "Full-Time",
          location: "Pune (Hybrid)",
          compensation: "₹18.5 LPA",
          requiredSkills: ["java", "aws", "node.js"],
        },
      },
      {
        title: "Cloud Solutions Engineer Intern",
        company: "Microsoft",
        sourceType: "on_campus",
        status: "active",
        reqs: {
          category: "Internships",
          location: "Hyderabad",
          compensation: "₹75,000/mo",
          requiredSkills: ["aws", "typescript", "node.js"],
        },
      },
    ];

    for (const j of seedJobs) {
      const hash = sha256(`seed:${college.id}:${j.company}:${j.title}`);
      const exists = await db
        .selectFrom("job_descriptions")
        .select(["id"])
        .where("content_hash", "=", hash)
        .executeTakeFirst();

      if (!exists) {
        await db
          .insertInto("job_descriptions")
          .values({
            created_by_user_id: studentUserId,
            title: j.title,
            company_name: j.company,
            source_type: j.sourceType,
            raw_text: `${j.company} - ${j.title}`,
            parsed_requirements: JSON.stringify(j.reqs),
            content_hash: hash,
            status: j.status,
          })
          .execute();
      }
    }
  } else {
    console.warn("Skipping job_descriptions (table not migrated in tenant DB yet)");
  }

  // 9. Alumni Mentors + Connect Thread + Session
  if (await hasTable(db, "alumni_profiles")) {
    const alumniSpecs = [
      {
        email: "priya.nair@sitrc.edu.in",
        firstName: "Priya",
        lastName: "Nair",
        company: "Microsoft",
        role: "SDE II",
        year: 2022,
        topics: ["Interview prep", "System design", "Referrals"],
      },
      {
        email: "rohan.mehta@sitrc.edu.in",
        firstName: "Rohan",
        lastName: "Mehta",
        company: "Atlassian",
        role: "Product analyst",
        year: 2021,
        topics: ["Career guidance", "Resume review"],
      },
      {
        email: "sneha.kulkarni@sitrc.edu.in",
        firstName: "Sneha",
        lastName: "Kulkarni",
        company: "Amazon",
        role: "Data engineer",
        year: 2020,
        topics: ["Cloud", "Mock interview"],
      },
    ];

    let priyaUserId = "";
    for (const a of alumniSpecs) {
      const idId = await ensurePlatformIdentity({
        email: a.email,
        firstName: a.firstName,
        lastName: a.lastName,
        passwordHash,
      });
      const uId = await ensureTenantUser({
        collegeId: college.id,
        identityId: idId,
        displayName: `${a.firstName} ${a.lastName}`,
        email: a.email,
      });
      if (a.firstName === "Priya") priyaUserId = uId;

      const existingAlumni = await db
        .selectFrom("alumni_profiles")
        .select(["id"])
        .where("user_id", "=", uId)
        .executeTakeFirst();

      if (!existingAlumni) {
        await db
          .insertInto("alumni_profiles")
          .values({
            user_id: uId,
            degree: "B.E. Computer Engineering",
            graduation_year: a.year,
            current_company: a.company,
            current_role: a.role,
            open_to_requests: true,
            monthly_request_limit: 4,
            typical_reply_days: 3,
            mentorship_topics: JSON.stringify(a.topics),
            verification_status: "verified",
            chat_access_status: "active",
            status: "active",
          })
          .execute();
      }
    }

    if (
      priyaUserId &&
      (await hasTable(db, "connection_requests")) &&
      (await hasTable(db, "connection_threads")) &&
      (await hasTable(db, "connection_messages")) &&
      (await hasTable(db, "mentorship_sessions"))
    ) {
      const existingReq = await db
        .selectFrom("connection_requests")
        .select(["id"])
        .where("student_user_id", "=", studentUserId)
        .where("alumni_user_id", "=", priyaUserId)
        .executeTakeFirst();

      if (!existingReq) {
        const reqRow = await db
          .insertInto("connection_requests")
          .values({
            student_user_id: studentUserId,
            alumni_user_id: priyaUserId,
            help_topic: "Interview prep",
            note: "Hi Priya, I am preparing for the Microsoft SDE interview. Could you share what the system design round was like?",
            share_name_degree: true,
            share_readiness_skills: true,
            share_resume: false,
            status: "accepted",
            responded_at: new Date(),
          })
          .returning(["id"])
          .executeTakeFirstOrThrow();

        const thread = await db
          .insertInto("connection_threads")
          .values({
            request_id: reqRow.id,
            student_user_id: studentUserId,
            alumni_user_id: priyaUserId,
            status: "active",
            last_message_at: new Date(),
          })
          .returning(["id"])
          .executeTakeFirstOrThrow();

        await db
          .insertInto("connection_messages")
          .values([
            {
              thread_id: thread.id,
              sender_user_id: studentUserId,
              body: "Hi Priya, thank you for accepting. Could you share what the system design round was like?",
              is_auto_flagged: false,
            },
            {
              thread_id: thread.id,
              sender_user_id: priyaUserId,
              body: "Sure! They gave me a notification service. Focus on queues, retries and how you handle scale.",
              is_auto_flagged: false,
            },
            {
              thread_id: thread.id,
              sender_user_id: priyaUserId,
              body: "I can do a 20-minute walkthrough on Friday if you like.",
              is_auto_flagged: false,
            },
          ])
          .execute();

        await db
          .insertInto("mentorship_sessions")
          .values({
            thread_id: thread.id,
            offered_by_user_id: priyaUserId,
            scheduled_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            duration_minutes: 20,
            meeting_mode: "video_call",
            status: "offered",
          })
          .execute();
      }
    }
  } else {
    console.warn("Skipping alumni_profiles / connect (tables not migrated in tenant DB yet)");
  }

  const [jobsList, alumniList, threadsList, skillsList] = await Promise.all([
    (await hasTable(db, "job_descriptions"))
      ? db.selectFrom("job_descriptions").select(["id", "title", "company_name", "source_type", "status"]).execute()
      : Promise.resolve([]),
    (await hasTable(db, "alumni_profiles"))
      ? db
          .selectFrom("alumni_profiles as ap")
          .innerJoin("users as u", "u.id", "ap.user_id")
          .select(["u.display_name", "u.institutional_email", "ap.current_company", "ap.current_role", "ap.graduation_year"])
          .execute()
      : Promise.resolve([]),
    (await hasTable(db, "connection_threads"))
      ? db.selectFrom("connection_threads").select(["id", "status"]).where("student_user_id", "=", studentUserId).execute()
      : Promise.resolve([]),
    (await hasTable(db, "student_skills"))
      ? db
          .selectFrom("student_skills as ss")
          .innerJoin("skills as s", "s.id", "ss.skill_id")
          .select(["s.name", "ss.verification_status"])
          .where("ss.student_id", "=", studentProfile.id)
          .execute()
      : Promise.resolve([]),
  ]);

  console.info("\n=== Seeded Backend Data Summary ===");
  console.info(`College:         ${college.name} (${college.college_code}) [id=${college.id}]`);
  console.info(`Student Email:   ${TARGET_EMAIL}`);
  console.info(`Password (all):  ${TARGET_PASSWORD}`);
  console.info(`Student User ID: ${studentUserId}`);
  console.info(`Student Prof ID: ${studentProfile.id}`);
  console.info(`Skills (${skillsList.length}):   ${skillsList.map((s) => `${s.name}(${s.verification_status})`).join(", ")}`);
  console.info(`Jobs (${jobsList.length}):     ${jobsList.map((j) => `${j.company_name} - ${j.title} [${j.id}]`).join(" | ")}`);
  console.info(`Alumni (${alumniList.length}):   ${alumniList.map((a) => `${a.display_name} (${a.institutional_email}) - ${a.current_role} @ ${a.current_company}`).join(" | ")}`);
  console.info(`Chat Threads:    ${threadsList.map((t) => `${t.id} (${t.status})`).join(", ") || "none"}`);
  console.info("===================================\n");

  await platformDb.destroy();
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
