import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, TenantAccessGrantsTable } from "../../../database";

const tenantAccessGrantsFieldsSchema = z.object({
  identity_id: z.uuid(),
  college_id: z.uuid(),
  approved_by: z.string().trim().min(1),
  tenant_role_id: z.uuid(),
  tenant_scope_id: z.uuid(),
  reason: z.string().trim().min(1),
  ticket_reference: z.string().trim().nullable(),
  status: z.string().trim().min(1).optional(),
  valid_from: z.coerce.date(),
  valid_until: z.coerce.date(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateTenantAccessGrantsSchema = z.object({
  status: z.string().trim().min(1).optional(),
  valid_until: z.coerce.date().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one tenant access grants field must be provided",
});

const listTenantAccessGrantsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateTenantAccessGrantsInput = z.input<typeof tenantAccessGrantsFieldsSchema>;
export type UpdateTenantAccessGrantsInput = z.input<typeof updateTenantAccessGrantsSchema>;
export type ListTenantAccessGrantsOptions = z.input<typeof listTenantAccessGrantsSchema>;
export type TenantAccessGrants = Selectable<TenantAccessGrantsTable>;

export class TenantAccessGrantsNotFoundError extends Error {
  constructor(id: string) {
    super(`tenant_access_grants record '${id}' was not found`);
    this.name = "TenantAccessGrantsNotFoundError";
  }
}

export function createTenantAccessGrantsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateTenantAccessGrantsInput): Promise<TenantAccessGrants> {
      const record = tenantAccessGrantsFieldsSchema.parse(input);
      const values: Insertable<TenantAccessGrantsTable> = {
        identity_id: record.identity_id,
        college_id: record.college_id,
        approved_by: record.approved_by,
        tenant_role_id: record.tenant_role_id,
        tenant_scope_id: record.tenant_scope_id,
        reason: record.reason,
        ticket_reference: record.ticket_reference,
        status: record.status,
        valid_from: record.valid_from,
        valid_until: record.valid_until,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("tenant_access_grants").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<TenantAccessGrants> {
      const record = await db.selectFrom("tenant_access_grants").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new TenantAccessGrantsNotFoundError(id);
      return record;
    },

    async list(options: ListTenantAccessGrantsOptions = {}): Promise<TenantAccessGrants[]> {
      const { limit, offset } = listTenantAccessGrantsSchema.parse(options);
      return db.selectFrom("tenant_access_grants").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateTenantAccessGrantsInput): Promise<TenantAccessGrants> {
      const record = updateTenantAccessGrantsSchema.parse(input);
      const changes: Updateable<TenantAccessGrantsTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.valid_until === undefined ? {} : { valid_until: record.valid_until }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("tenant_access_grants").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new TenantAccessGrantsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<TenantAccessGrants> {
      throw new Error("tenant_access_grants records cannot be hard-deleted");
      
    },
  };
}
