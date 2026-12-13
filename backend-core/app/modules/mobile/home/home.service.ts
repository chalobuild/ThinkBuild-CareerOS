import { platformDb } from "../../../config/database";
import { getTenantDb } from "../../../database/tenantDb.helper";

export interface ReadinessBreakdownItem{
    id: string;
    label: string;
    percentage: number;
    statusPill?: string;
    tone: 'purple' | 'amber';
}

export async function getStudentHomeSummary(input: {collegeId: string, tenantUserId: string;}){
    const [college, db] = await Promise.all([
        platformDb.selectFrom('colleges').select(['id', 'name', 'college_code', 'slug'])
        .where('id', '=', input.collegeId)
        .executeTakeFirst(),
        getTenantDb(input.collegeId)
    ]);

    const user = await db
        .selectFrom("users")
        .select(["id", "display_name", "institutional_email", "status"])
        .where("id", "=", input.tenantUserId)
        .where("deleted_at", "is", null)
        .executeTakeFirstOrThrow();

    const studentProfile = await db
        .selectFrom("student_profiles")
        .select(["id", "degree", "graduation_year", "enrollment_number"])
        .where("user_id", "=", user.id)
        .executeTakeFirst();

    if(!studentProfile){
        throw new Error("Student profile not found for this tenant user");
    }

    const [readinessRows, verifiedSkillsRows, atsRow, academicRow, pendingAssessments] = await Promise.all([
        db
        .selectFrom("student_readiness_scores")
        .select(["score", "components", "evaluated_at"])
        .where("student_id", "=", studentProfile.id)
        .orderBy("evaluated_at", "desc")
        .limit(2)
        .execute(),
        db
        .selectFrom("student_skills")
        .select((eb) => eb.fn.count<string>("id").as("total"))
        .where("student_id", "=", studentProfile.id)
        .where("verification_status", "=", "verified")
        .executeTakeFirst(),
        db
        .selectFrom("resume_ats_evaluations as rae")
        .select(["rae.overall_score"])
        .where("rae.student_id", "=", studentProfile.id)
        .orderBy("rae.evaluated_at", "desc")
        .limit(1)
        .executeTakeFirst(),
        db
        .selectFrom("student_academic_records")
        .select(["metric_value", "max_value"])
        .where("student_id", "=", studentProfile.id)
        .orderBy("created_at", "desc")
        .limit(1)
        .executeTakeFirst(),
        db
        .selectFrom("student_assessments as sa")
        .innerJoin("assessments as a", "a.id", "sa.assessment_id")
        .select(["sa.id", "a.title", "a.assessment_type", "a.configuration", "sa.status"])
        .where("sa.student_id", "=", studentProfile.id)
        .where("sa.status", "in", ["assigned", "pending"])
        .orderBy("sa.created_at", "desc")
        .limit(3)
        .execute(),
    ]);

    const latestScore = readinessRows[0] ? Math.round(Number(readinessRows[0].score)) : 0;

    const previousScore = readinessRows[1] ? Math.round(Number(readinessRows[1].score)) : latestScore;

    const weeklyDelta = latestScore - previousScore;

    const components = (readinessRows[0]?.components ?? {}) as Record<string, number>;

    const atsScore = Math.round(
        Number(components.atsQuality ?? atsRow?.overall_score ?? 0)
    );

    const skillsScore = Math.round(
        Number(components.verifiedSkills ?? Math.min(100, Number(verifiedSkillsRows?.total ?? 0) * 15))
    );

    const academicPercent =
        academicRow?.metric_value && academicRow?.max_value && Number(academicRow.max_value) > 0
            ? (Number(academicRow.metric_value) / Number(academicRow.max_value)) * 100
            : academicRow?.metric_value
                ? Number(academicRow.metric_value) * 10
                : 0;

    const academicsScore = Math.round(
        Number(components.academicsAndProjects ?? academicPercent)
    );

    const interviewScore = Math.round(Number(components.interviewCompetency ?? 0));
    const profileMatchScore = Math.round(Number(components.profileMatch ?? 0));

    const breakdown: ReadinessBreakdownItem[] = [
    {
      id: "ats",
      label: "Resume ATS quality",
      percentage: atsScore,
      tone: atsScore < 70 ? "amber" : "purple",
      ...(atsScore < 70 ? { statusPill: "Needs focus" } : {}),
    },
    {
      id: "skills",
      label: "Verified technical skills",
      percentage: skillsScore,
      tone: skillsScore < 70 ? "amber" : "purple",
      ...(skillsScore < 70 ? { statusPill: "Needs focus" } : {}),
    },
    {
      id: "academics",
      label: "Academics and projects",
      percentage: academicsScore,
      tone: academicsScore < 70 ? "amber" : "purple",
      ...(academicsScore < 70 ? { statusPill: "Needs focus" } : {}),
    },
    {
      id: "interview",
      label: "Interview competency",
      percentage: interviewScore,
      tone: interviewScore < 70 ? "amber" : "purple",
      ...(interviewScore < 70 ? { statusPill: "Needs focus" } : {}),
    },
    {
      id: "match",
      label: "Applications and profile match",
      percentage: profileMatchScore,
      tone: profileMatchScore < 70 ? "amber" : "purple",
      ...(profileMatchScore < 70 ? { statusPill: "Needs focus" } : {}),
    },
  ];

  const firstName = user.display_name.trim().split(/\s+/)[0] || user.display_name;
  const collegeCode = college?.college_code?.toUpperCase() ?? "CAMPUS";

  return {
    batchStatus: "Live batch",
    greetingName: firstName,
    degree: studentProfile.degree ?? "Undergraduate",
    collegeBatch: `${collegeCode} ${studentProfile.graduation_year ?? ""}`.trim(),
    readiness: {
      score: latestScore,
      weeklyDelta,
      verifiedBy: `Verified by ${collegeCode} T&P`,
      tierTitle: latestScore >= 75 ? "Elite placement tier" : "Placement ready tier",
      breakdown,
    },
    nextBestActions: pendingAssessments.map((item, index) => {
      const cfg = (item.configuration ?? {}) as Record<string, unknown>;
      const durationMinutes =
        typeof cfg.duration_minutes === "number" ? cfg.duration_minutes : null;
      return {
        id: item.id,
        step: index + 1,
        title: `Complete ${item.title}`,
        subtitle: durationMinutes
          ? `About ${durationMinutes} minutes · ${item.assessment_type}`
          : `Pending ${item.assessment_type} assessment`,
        status: item.status,
      };
    }),
  };
}