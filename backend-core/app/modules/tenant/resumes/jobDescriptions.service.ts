import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, JobDescriptionsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const jobDescriptionsFieldsSchema = z.object({
  created_by_user_id: z.string(),
  title: z.string(),
  company_name: z.string().nullable(),
  source_type: z.string(),
  source_resource_id: z.string().nullable(),
  raw_text: z.string(),
  parsed_requirements: z.json().optional(),
  content_hash: z.string(),
  status: z.string().optional(),
}).strict();
const updateJobDescriptionsSchema = z.object({
  created_by_user_id: z.string().optional(),
  title: z.string().optional(),
  company_name: z.string().nullable().optional(),
  source_type: z.string().optional(),
  source_resource_id: z.string().nullable().optional(),
  raw_text: z.string().optional(),
  parsed_requirements: z.json().optional(),
  content_hash: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one job descriptions field must be provided",
});

export type CreateJobDescriptionsInput = z.input<typeof jobDescriptionsFieldsSchema>;
export type UpdateJobDescriptionsInput = z.input<typeof updateJobDescriptionsSchema>;
export type JobDescriptions = Selectable<JobDescriptionsTable>;
export type ListJobDescriptionsOptions = { limit?: number; offset?: number };

export class JobDescriptionsNotFoundError extends Error {
  constructor(id: string) {
    super(`job_descriptions record '${id}' was not found`);
    this.name = "JobDescriptionsNotFoundError";
  }
}

export function createJobDescriptionsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "job_descriptions", {
    createSchema: jobDescriptionsFieldsSchema,
    updateSchema: updateJobDescriptionsSchema,
    createFields: ["created_by_user_id", "title", "company_name", "source_type", "source_resource_id", "raw_text", "parsed_requirements", "content_hash", "status"],
    updateFields: ["created_by_user_id", "title", "company_name", "source_type", "source_resource_id", "raw_text", "parsed_requirements", "content_hash", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new JobDescriptionsNotFoundError(id),
  });
}
