import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, TenantProvisioningJobsTable } from "../../../database";

const tenantProvisioningJobsFieldsSchema = z.object({
  college_id: z.uuid(),
  job_type: z.string().trim().min(1),
  idempotency_key: z.string().trim().min(1),
  status: z.string().trim().min(1).optional(),
  attempts: z.number().int().optional(),
  scheduled_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable(),
  error_message: z.string().trim().nullable(),
  payload: z.json().transform((value) => JSON.stringify(value)).optional(),
}).strict();
const updateTenantProvisioningJobsSchema = z.object({
  status: z.string().trim().min(1).optional(),
  attempts: z.number().int().optional(),
  scheduled_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  error_message: z.string().trim().nullable().optional(),
  payload: z.json().transform((value) => JSON.stringify(value)).optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one tenant provisioning jobs field must be provided",
});

const listTenantProvisioningJobsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateTenantProvisioningJobsInput = z.input<typeof tenantProvisioningJobsFieldsSchema>;
export type UpdateTenantProvisioningJobsInput = z.input<typeof updateTenantProvisioningJobsSchema>;
export type ListTenantProvisioningJobsOptions = z.input<typeof listTenantProvisioningJobsSchema>;
export type TenantProvisioningJobs = Selectable<TenantProvisioningJobsTable>;

export class TenantProvisioningJobsNotFoundError extends Error {
  constructor(id: string) {
    super(`tenant_provisioning_jobs record '${id}' was not found`);
    this.name = "TenantProvisioningJobsNotFoundError";
  }
}

export function createTenantProvisioningJobsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateTenantProvisioningJobsInput): Promise<TenantProvisioningJobs> {
      const record = tenantProvisioningJobsFieldsSchema.parse(input);
      const values: Insertable<TenantProvisioningJobsTable> = {
        college_id: record.college_id,
        job_type: record.job_type,
        idempotency_key: record.idempotency_key,
        status: record.status,
        attempts: record.attempts,
        scheduled_at: record.scheduled_at,
        lease_expires_at: record.lease_expires_at,
        error_message: record.error_message,
        payload: record.payload,
      };
      return db.insertInto("tenant_provisioning_jobs").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<TenantProvisioningJobs> {
      const record = await db.selectFrom("tenant_provisioning_jobs").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new TenantProvisioningJobsNotFoundError(id);
      return record;
    },

    async list(options: ListTenantProvisioningJobsOptions = {}): Promise<TenantProvisioningJobs[]> {
      const { limit, offset } = listTenantProvisioningJobsSchema.parse(options);
      return db.selectFrom("tenant_provisioning_jobs").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateTenantProvisioningJobsInput): Promise<TenantProvisioningJobs> {
      const record = updateTenantProvisioningJobsSchema.parse(input);
      const changes: Updateable<TenantProvisioningJobsTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.attempts === undefined ? {} : { attempts: record.attempts }),
        ...(record.scheduled_at === undefined ? {} : { scheduled_at: record.scheduled_at }),
        ...(record.lease_expires_at === undefined ? {} : { lease_expires_at: record.lease_expires_at }),
        ...(record.error_message === undefined ? {} : { error_message: record.error_message }),
        ...(record.payload === undefined ? {} : { payload: record.payload }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("tenant_provisioning_jobs").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new TenantProvisioningJobsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<TenantProvisioningJobs> {
      throw new Error("tenant_provisioning_jobs records cannot be hard-deleted");
      
    },
  };
}
