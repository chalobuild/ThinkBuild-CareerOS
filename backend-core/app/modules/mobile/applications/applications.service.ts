import crypto from "node:crypto";
import { z } from "zod";
import { getTenantDb } from "../../../database/tenantDb.helper";

export const submitOffCampusSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  roleTitle: z.string().trim().min(2).max(120),
  roleType: z.enum(["Full-Time", "Internship"]),
  submissionType: z.enum([
    "Applied Off-Campus",
    "Share Job Lead",
    "Offer Received",
  ]),
  compensation: z.string().trim().max(80).optional(),
  jobUrl: z.string().trim().url(),
  hasProof: z.boolean().default(false),
  proofReference: z.string().trim().max(300).optional(),
});

export const verifyOffCampusSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
  notes: z.string().trim().max(500).optional(),
});

function parseRewardPoints(description: string | null): number {
  if (!description) return 0;
  try {
    const parsed = JSON.parse(description) as { points?: unknown };
    return typeof parsed.points === "number" ? parsed.points : 0;
  } catch {
    return 0;
  }
}

export async function getStudentApplicationsAndRewards(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", input.tenantUserId)
    .executeTakeFirstOrThrow();

  const [offCampusJobs, pendingAssessments, rewardRows] = await Promise.all([
    db
      .selectFrom("job_descriptions")
      .select([
        "id",
        "title",
        "company_name",
        "parsed_requirements",
        "status",
        "created_at",
      ])
      .where("created_by_user_id", "=", input.tenantUserId)
      .where("source_type", "=", "off_campus")
      .orderBy("created_at", "desc")
      .execute(),
    db
      .selectFrom("student_assessments as sa")
      .innerJoin("assessments as a", "a.id", "sa.assessment_id")
      .select(["sa.id", "a.title", "a.assessment_type", "sa.status", "sa.created_at"])
      .where("sa.student_id", "=", studentProfile.id)
      .where("sa.status", "in", ["assigned", "pending"])
      .orderBy("sa.created_at", "desc")
      .execute(),
    db
      .selectFrom("student_achievements")
      .select(["id", "title", "description", "verification_status", "created_at"])
      .where("student_id", "=", studentProfile.id)
      .where("title", "like", "Off-Campus Reward:%")
      .orderBy("created_at", "desc")
      .execute(),
  ]);

  const totalRewardPoints = rewardRows.reduce(
    (sum, r) => sum + parseRewardPoints(r.description),
    0
  );

  return {
    rewardPoints: totalRewardPoints,
    offCampusCount: offCampusJobs.length,
    offCampusSubmissions: offCampusJobs.map((job) => ({
      id: job.id,
      companyName: job.company_name ?? "Company",
      roleTitle: job.title,
      status: job.status,
      metadata: job.parsed_requirements,
      createdAt: job.created_at,
    })),
    pendingAssessments,
    rewards: rewardRows.map((r) => ({
      id: r.id,
      title: r.title,
      points: parseRewardPoints(r.description),
      verificationStatus: r.verification_status,
      createdAt: r.created_at,
    })),
  };
}

export async function submitOffCampusApplication(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof submitOffCampusSchema>;
}) {
  const db = await getTenantDb(input.collegeId);
  const studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", input.tenantUserId)
    .executeTakeFirstOrThrow();

  const earnedPoints = 50 + (input.data.hasProof ? 25 : 0);
  const contentHash = crypto
    .createHash("sha256")
    .update(
      `${input.tenantUserId}:${input.data.companyName}:${input.data.roleTitle}:${input.data.jobUrl}`
    )
    .digest("hex");

  return db.transaction().execute(async (trx) => {
    const jobDesc = await trx
      .insertInto("job_descriptions")
      .values({
        created_by_user_id: input.tenantUserId,
        title: input.data.roleTitle,
        company_name: input.data.companyName,
        source_type: "off_campus",
        raw_text: input.data.jobUrl,
        parsed_requirements: JSON.stringify({
          roleType: input.data.roleType,
          submissionType: input.data.submissionType,
          compensation: input.data.compensation ?? null,
          jobUrl: input.data.jobUrl,
          hasProof: input.data.hasProof,
          proofReference: input.data.proofReference ?? null,
          rewardPoints: earnedPoints,
        }),
        content_hash: contentHash,
        status: "pending_verification",
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const evidence = await trx
      .insertInto("student_evidence")
      .values({
        student_id: studentProfile.id,
        source_type: "off_campus_submission",
        source_id: jobDesc.id,
        summary: `${input.data.companyName} · ${input.data.roleTitle} (${input.data.submissionType})`,
        status: "pending",
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const reward = await trx
      .insertInto("student_achievements")
      .values({
        student_id: studentProfile.id,
        title: `Off-Campus Reward: +${earnedPoints} pts`,
        description: JSON.stringify({
          points: earnedPoints,
          jobDescriptionId: jobDesc.id,
          evidenceId: evidence.id,
          submissionType: input.data.submissionType,
        }),
        verification_status: "pending",
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return {
      earnedPoints,
      jobDescription: jobDesc,
      evidence,
      reward,
    };
  });
}

export async function verifyOffCampusSubmission(input: {
  collegeId: string;
  reviewerUserId: string;
  jobDescriptionId: string;
  decision: "verified" | "rejected";
  notes?: string;
}) {
  const db = await getTenantDb(input.collegeId);
  return db.transaction().execute(async (trx) => {
    const job = await trx
      .updateTable("job_descriptions")
      .set({
        status: input.decision === "verified" ? "verified" : "rejected",
        updated_at: new Date(),
      })
      .where("id", "=", input.jobDescriptionId)
      .where("source_type", "=", "off_campus")
      .returningAll()
      .executeTakeFirstOrThrow();

    const evidence = await trx
      .updateTable("student_evidence")
      .set({
        status: input.decision === "verified" ? "verified" : "rejected",
        updated_at: new Date(),
      })
      .where("source_type", "=", "off_campus_submission")
      .where("source_id", "=", job.id)
      .returningAll()
      .executeTakeFirst();

    if (evidence) {
      await trx
        .insertInto("verification_records")
        .values({
          student_id: evidence.student_id,
          evidence_id: evidence.id,
          verified_by_user_id: input.reviewerUserId,
          verification_type: "off_campus_submission",
          decision: input.decision,
          notes: input.notes ?? null,
          metadata: JSON.stringify({ jobDescriptionId: job.id }),
        })
        .execute();

      await trx
        .updateTable("student_achievements")
        .set({
          verification_status: input.decision === "verified" ? "verified" : "rejected",
          updated_at: new Date(),
        })
        .where("student_id", "=", evidence.student_id)
        .where("title", "like", "Off-Campus Reward:%")
        .execute();
    }

    return { job, evidence };
  });
}
