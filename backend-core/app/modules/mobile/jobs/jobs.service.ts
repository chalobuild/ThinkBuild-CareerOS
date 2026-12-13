import { z } from "zod";
import { getTenantDb } from "../../../database/tenantDb.helper";

export const applyJobSchema = z.object({
  resumeVersionId: z.string().uuid().optional(),
  note: z.string().trim().max(500).optional(),
});

interface ParsedJobRequirements {
  category?: string;
  location?: string;
  compensation?: string;
  requiredSkills?: string[];
  closesAt?: string;
}

function parseRequirements(raw: unknown): ParsedJobRequirements {
  if (!raw || typeof raw !== "object") return {};
  return raw as ParsedJobRequirements;
}

export async function listMobileJobs(input: {
  collegeId: string;
  tenantUserId: string;
  category?: string;
  search?: string;
  onlyEligible?: boolean;
}) {
  const db = await getTenantDb(input.collegeId);
  const studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", input.tenantUserId)
    .executeTakeFirstOrThrow();

  const [jobs, studentSkills, evidenceRows] = await Promise.all([
    db
      .selectFrom("job_descriptions")
      .select([
        "id",
        "title",
        "company_name",
        "source_type",
        "parsed_requirements",
        "status",
        "created_at",
      ])
      .where("status", "in", ["active", "verified"])
      .orderBy("created_at", "desc")
      .execute(),
    db
      .selectFrom("student_skills as ss")
      .innerJoin("skills as s", "s.id", "ss.skill_id")
      .select(["s.normalized_name", "ss.verification_status"])
      .where("ss.student_id", "=", studentProfile.id)
      .execute(),
    db
      .selectFrom("student_evidence")
      .select(["source_type", "source_id", "status"])
      .where("student_id", "=", studentProfile.id)
      .where("source_type", "in", ["job_saved", "job_application"])
      .execute(),
  ]);

  const studentSkillSet = new Set(
    studentSkills.map((s) => s.normalized_name.toLowerCase())
  );
  const savedSet = new Set(
    evidenceRows
      .filter((e) => e.source_type === "job_saved" && e.status === "active")
      .map((e) => e.source_id)
  );
  const appliedSet = new Set(
    evidenceRows
      .filter((e) => e.source_type === "job_application")
      .map((e) => e.source_id)
  );

  const searchLower = input.search?.trim().toLowerCase() ?? "";

  const enriched = jobs.map((job) => {
    const reqs = parseRequirements(job.parsed_requirements);
    const required = Array.isArray(reqs.requiredSkills) ? reqs.requiredSkills : [];
    const matchedSkills = required.filter((s) =>
      studentSkillSet.has(s.toLowerCase())
    );
    const missingSkills = required.filter(
      (s) => !studentSkillSet.has(s.toLowerCase())
    );
    const matchPercent =
      required.length > 0
        ? Math.round((matchedSkills.length / required.length) * 100)
        : 85;
    const isEligible = missingSkills.length <= 1;

    return {
      id: job.id,
      title: job.title,
      companyName: job.company_name ?? "Partner Company",
      sourceType: job.source_type,
      category: reqs.category ?? (job.source_type === "on_campus" ? "Campus" : "Full-Time"),
      location: reqs.location ?? "Remote / Hybrid",
      compensation: reqs.compensation ?? null,
      closesAt: reqs.closesAt ?? null,
      requiredSkills: required,
      matchedSkills,
      missingSkills,
      matchPercent,
      isEligible,
      isSaved: savedSet.has(job.id),
      hasApplied: appliedSet.has(job.id),
      createdAt: job.created_at,
    };
  });

  const filtered = enriched.filter((item) => {
    if (input.onlyEligible && !item.isEligible) return false;
    if (input.category && input.category !== "All") {
      if (input.category === "Saved" && !item.isSaved) return false;
      if (input.category !== "Saved" && item.category !== input.category) return false;
    }
    if (searchLower) {
      const hay =
        `${item.title} ${item.companyName} ${item.requiredSkills.join(" ")}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return {
    totalMatched: filtered.length,
    jobs: filtered,
  };
}

export async function getMobileJobDetail(input: {
  collegeId: string;
  tenantUserId: string;
  jobId: string;
}) {
  const { jobs } = await listMobileJobs({
    collegeId: input.collegeId,
    tenantUserId: input.tenantUserId,
  });
  const job = jobs.find((j) => j.id === input.jobId);
  if (!job) {
    throw new Error(`Job '${input.jobId}' not found`);
  }
  return job;
}

export async function toggleSaveJob(input: {
  collegeId: string;
  tenantUserId: string;
  jobId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", input.tenantUserId)
    .executeTakeFirstOrThrow();

  const existing = await db
    .selectFrom("student_evidence")
    .select(["id", "status"])
    .where("student_id", "=", studentProfile.id)
    .where("source_type", "=", "job_saved")
    .where("source_id", "=", input.jobId)
    .executeTakeFirst();

  if (existing) {
    const nextStatus = existing.status === "active" ? "removed" : "active";
    await db
      .updateTable("student_evidence")
      .set({ status: nextStatus, updated_at: new Date() })
      .where("id", "=", existing.id)
      .execute();
    return { jobId: input.jobId, isSaved: nextStatus === "active" };
  }

  await db
    .insertInto("student_evidence")
    .values({
      student_id: studentProfile.id,
      source_type: "job_saved",
      source_id: input.jobId,
      summary: "Saved job bookmark",
      status: "active",
    })
    .execute();

  return { jobId: input.jobId, isSaved: true };
}

export async function applyToJob(input: {
  collegeId: string;
  tenantUserId: string;
  jobId: string;
  data: z.infer<typeof applyJobSchema>;
}) {
  const db = await getTenantDb(input.collegeId);
  const studentProfile = await db
    .selectFrom("student_profiles")
    .select(["id"])
    .where("user_id", "=", input.tenantUserId)
    .executeTakeFirstOrThrow();

  const job = await db
    .selectFrom("job_descriptions")
    .select(["id", "title", "company_name", "status"])
    .where("id", "=", input.jobId)
    .executeTakeFirst();

  if (!job || (job.status !== "active" && job.status !== "verified")) {
    throw new Error("Job is not open for applications");
  }

  const existing = await db
    .selectFrom("student_evidence")
    .select(["id"])
    .where("student_id", "=", studentProfile.id)
    .where("source_type", "=", "job_application")
    .where("source_id", "=", job.id)
    .executeTakeFirst();

  if (existing) {
    throw new Error("You have already applied to this role");
  }

  return db
    .insertInto("student_evidence")
    .values({
      student_id: studentProfile.id,
      source_type: "job_application",
      source_id: job.id,
      source_version: input.data.resumeVersionId ?? null,
      summary: input.data.note ?? `Applied to ${job.company_name ?? "Company"} · ${job.title}`,
      status: "submitted",
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}
