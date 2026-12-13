import { z } from "zod";
import { platformDb } from "../../../config/database";
import { getTenantDb } from "../../../database/tenantDb.helper";

export const updateProfileSchema = z
  .object({
    headline: z.string().trim().max(160).nullable().optional(),
    bio: z.string().trim().max(1000).nullable().optional(),
    githubUrl: z.string().trim().url().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one profile field must be provided",
  });

async function getStudentProfileRow(collegeId: string, tenantUserId: string) {
  const db = await getTenantDb(collegeId);
  const user = await db
    .selectFrom("users")
    .select(["id", "display_name", "institutional_email", "status"])
    .where("id", "=", tenantUserId)
    .where("deleted_at", "is", null)
    .executeTakeFirstOrThrow();

  const studentProfile = await db
    .selectFrom("student_profiles")
    .selectAll()
    .where("user_id", "=", user.id)
    .executeTakeFirstOrThrow();

  return { db, user, studentProfile };
}

export async function getMobileProfile(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const [college, { db, user, studentProfile }] = await Promise.all([
    platformDb
      .selectFrom("colleges")
      .select(["id", "name", "college_code", "slug"])
      .where("id", "=", input.collegeId)
      .executeTakeFirst(),
    getStudentProfileRow(input.collegeId, input.tenantUserId),
  ]);

  const [readinessRow, verifiedSkillsRow, latestAcademic, integrations] =
    await Promise.all([
      db
        .selectFrom("student_readiness_scores")
        .select(["score", "evaluated_at"])
        .where("student_id", "=", studentProfile.id)
        .orderBy("evaluated_at", "desc")
        .limit(1)
        .executeTakeFirst(),
      db
        .selectFrom("student_skills")
        .select((eb) => eb.fn.count<string>("id").as("total"))
        .where("student_id", "=", studentProfile.id)
        .where("verification_status", "=", "verified")
        .executeTakeFirst(),
      db
        .selectFrom("student_academic_records")
        .select(["metric_name", "metric_value", "max_value", "academic_period"])
        .where("student_id", "=", studentProfile.id)
        .orderBy("created_at", "desc")
        .limit(1)
        .executeTakeFirst(),
      db
        .selectFrom("student_integrations")
        .select(["id", "provider", "profile_url", "status", "last_synced_at"])
        .where("student_id", "=", studentProfile.id)
        .execute(),
    ]);

  const parts = user.display_name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : user.display_name.slice(0, 2).toUpperCase();

  return {
    user: {
      id: user.id,
      name: user.display_name,
      initials,
      email: user.institutional_email,
      degree: studentProfile.degree,
      college: college?.college_code?.toUpperCase() ?? "CAMPUS",
      collegeName: college?.name ?? "Campus",
      graduationYear: studentProfile.graduation_year,
      enrollmentNumber: studentProfile.enrollment_number,
      headline: studentProfile.headline,
      bio: studentProfile.bio,
    },
    readinessPercentage: readinessRow ? Math.round(Number(readinessRow.score)) : 0,
    verifiedSkillsCount: Number(verifiedSkillsRow?.total ?? 0),
    latestAcademic: latestAcademic
      ? {
          metricName: latestAcademic.metric_name,
          metricValue: Number(latestAcademic.metric_value),
          maxValue: latestAcademic.max_value ? Number(latestAcademic.max_value) : null,
          academicPeriod: latestAcademic.academic_period,
        }
      : null,
    integrations,
  };
}

export async function updateMobileProfile(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof updateProfileSchema>;
}) {
  const { db, studentProfile } = await getStudentProfileRow(
    input.collegeId,
    input.tenantUserId
  );

  return db.transaction().execute(async (trx) => {
    let updatedProfile = studentProfile;

    if (input.data.headline !== undefined || input.data.bio !== undefined) {
      updatedProfile = await trx
        .updateTable("student_profiles")
        .set({
          ...(input.data.headline !== undefined
            ? { headline: input.data.headline }
            : {}),
          ...(input.data.bio !== undefined ? { bio: input.data.bio } : {}),
          updated_at: new Date(),
        })
        .where("id", "=", studentProfile.id)
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    if (input.data.githubUrl !== undefined) {
      const existing = await trx
        .selectFrom("student_integrations")
        .select(["id"])
        .where("student_id", "=", studentProfile.id)
        .where("provider", "=", "github")
        .executeTakeFirst();

      if (existing) {
        await trx
          .updateTable("student_integrations")
          .set({
            profile_url: input.data.githubUrl,
            status: "connected",
            updated_at: new Date(),
          })
          .where("id", "=", existing.id)
          .execute();
      } else {
        await trx
          .insertInto("student_integrations")
          .values({
            student_id: studentProfile.id,
            provider: "github",
            profile_url: input.data.githubUrl,
            status: "connected",
          })
          .execute();
      }
    }

    return updatedProfile;
  });
}

export async function getSkillsMatrix(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const { db, studentProfile } = await getStudentProfileRow(
    input.collegeId,
    input.tenantUserId
  );

  const rows = await db
    .selectFrom("student_skills as ss")
    .innerJoin("skills as s", "s.id", "ss.skill_id")
    .select([
      "ss.id",
      "s.id as skill_id",
      "s.name",
      "s.category",
      "ss.proficiency",
      "ss.verification_status",
      "ss.last_assessed_at",
    ])
    .where("ss.student_id", "=", studentProfile.id)
    .orderBy("ss.verification_status", "asc")
    .orderBy("s.name", "asc")
    .execute();

  const verified = rows.filter((r) => r.verification_status === "verified");
  const gaps = rows.filter((r) => r.verification_status !== "verified");

  return {
    verifiedCount: verified.length,
    gapsCount: gaps.length,
    verified,
    gaps,
  };
}

export async function getAcademicsRecords(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const { db, studentProfile } = await getStudentProfileRow(
    input.collegeId,
    input.tenantUserId
  );

  const records = await db
    .selectFrom("student_academic_records")
    .selectAll()
    .where("student_id", "=", studentProfile.id)
    .orderBy("created_at", "asc")
    .execute();

  return {
    enrollmentNumber: studentProfile.enrollment_number,
    degree: studentProfile.degree,
    graduationYear: studentProfile.graduation_year,
    records: records.map((r) => ({
      id: r.id,
      academicPeriod: r.academic_period,
      institutionName: r.institution_name,
      recordType: r.record_type,
      metricName: r.metric_name,
      metricValue: Number(r.metric_value),
      maxValue: r.max_value ? Number(r.max_value) : null,
      verificationStatus: r.verification_status,
    })),
  };
}
