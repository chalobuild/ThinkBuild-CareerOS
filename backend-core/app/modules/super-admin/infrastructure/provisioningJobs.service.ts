import { platformDb } from "../../../config/database";

export async function listProvisioningJobs(limit = 50) {
  return platformDb
    .selectFrom("tenant_provisioning_jobs as j")
    .innerJoin("colleges as c", "c.id", "j.college_id")
    .select([
      "j.id",
      "j.college_id",
      "c.name as college_name",
      "c.college_code",
      "j.job_type",
      "j.status",
      "j.attempts",
      "j.scheduled_at",
      "j.error_message",
      "j.created_at",
      "j.updated_at",
    ])
    .orderBy("j.created_at", "desc")
    .limit(limit)
    .execute();
}

export async function getJobDetails(jobId: string) {
  const job = await platformDb
    .selectFrom("tenant_provisioning_jobs as j")
    .innerJoin("colleges as c", "c.id", "j.college_id")
    .select([
      "j.id",
      "j.college_id",
      "c.name as college_name",
      "j.job_type",
      "j.status",
      "j.attempts",
      "j.scheduled_at",
      "j.error_message",
      "j.created_at",
      "j.updated_at",
    ])
    .where("j.id", "=", jobId)
    .executeTakeFirst();

  if (!job) throw new Error(`Provisioning job '${jobId}' not found`);
  return job;
}

export async function retryProvisioningJob(jobId: string) {
  const updated = await platformDb
    .updateTable("tenant_provisioning_jobs")
    .set({
      status: "queued",
      error_message: null,
      scheduled_at: new Date(),
      lease_expires_at: null,
      updated_at: new Date(),
    })
    .where("id", "=", jobId)
    .where("status", "=", "failed")
    .returning(["id", "college_id", "job_type", "status", "attempts", "scheduled_at"])
    .executeTakeFirst();

  if (!updated) throw new Error(`Failed provisioning job '${jobId}' not found`);
  return updated;
}
