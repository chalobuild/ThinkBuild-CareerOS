import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, CollegeSsoPoliciesTable } from "../../../database";

const collegeSsoPoliciesFieldsSchema = z.object({
  college_id: z.uuid(),
  provider_id: z.uuid(),
  status: z.string().trim().min(1).optional(),
  require_workspace: z.boolean().optional(),
  allow_personal_google: z.boolean().optional(),
  allow_jit_registration: z.boolean().optional(),
  require_mfa: z.boolean().optional(),
}).strict();
const updateCollegeSsoPoliciesSchema = z.object({
  status: z.string().trim().min(1).optional(),
  require_workspace: z.boolean().optional(),
  allow_personal_google: z.boolean().optional(),
  allow_jit_registration: z.boolean().optional(),
  require_mfa: z.boolean().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one college sso policies field must be provided",
});

const listCollegeSsoPoliciesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateCollegeSsoPoliciesInput = z.input<typeof collegeSsoPoliciesFieldsSchema>;
export type UpdateCollegeSsoPoliciesInput = z.input<typeof updateCollegeSsoPoliciesSchema>;
export type ListCollegeSsoPoliciesOptions = z.input<typeof listCollegeSsoPoliciesSchema>;
export type CollegeSsoPolicies = Selectable<CollegeSsoPoliciesTable>;

export class CollegeSsoPoliciesNotFoundError extends Error {
  constructor(id: string) {
    super(`college_sso_policies record '${id}' was not found`);
    this.name = "CollegeSsoPoliciesNotFoundError";
  }
}

export function createCollegeSsoPoliciesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateCollegeSsoPoliciesInput): Promise<CollegeSsoPolicies> {
      const record = collegeSsoPoliciesFieldsSchema.parse(input);
      const values: Insertable<CollegeSsoPoliciesTable> = {
        college_id: record.college_id,
        provider_id: record.provider_id,
        status: record.status,
        require_workspace: record.require_workspace,
        allow_personal_google: record.allow_personal_google,
        allow_jit_registration: record.allow_jit_registration,
        require_mfa: record.require_mfa,
      };
      return db.insertInto("college_sso_policies").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<CollegeSsoPolicies> {
      const record = await db.selectFrom("college_sso_policies").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new CollegeSsoPoliciesNotFoundError(id);
      return record;
    },

    async list(options: ListCollegeSsoPoliciesOptions = {}): Promise<CollegeSsoPolicies[]> {
      const { limit, offset } = listCollegeSsoPoliciesSchema.parse(options);
      return db.selectFrom("college_sso_policies").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateCollegeSsoPoliciesInput): Promise<CollegeSsoPolicies> {
      const record = updateCollegeSsoPoliciesSchema.parse(input);
      const changes: Updateable<CollegeSsoPoliciesTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.require_workspace === undefined ? {} : { require_workspace: record.require_workspace }),
        ...(record.allow_personal_google === undefined ? {} : { allow_personal_google: record.allow_personal_google }),
        ...(record.allow_jit_registration === undefined ? {} : { allow_jit_registration: record.allow_jit_registration }),
        ...(record.require_mfa === undefined ? {} : { require_mfa: record.require_mfa }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("college_sso_policies").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new CollegeSsoPoliciesNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<CollegeSsoPolicies> {
      const deleted = await db.deleteFrom("college_sso_policies").where("id", "=", id).returningAll().executeTakeFirst();
      if (!deleted) throw new CollegeSsoPoliciesNotFoundError(id);
      return deleted;
    },
  };
}
