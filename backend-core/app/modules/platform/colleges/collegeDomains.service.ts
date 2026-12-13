import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, CollegeDomainsTable } from "../../../database";

const collegeDomainsFieldsSchema = z.object({
  college_id: z.uuid(),
  domain: z.string().trim().min(1),
  domain_type: z.string().trim().min(1),
  verification_status: z.string().trim().min(1).optional(),
  verification_token_hash: z.string().trim().nullable(),
  verified_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateCollegeDomainsSchema = z.object({
  domain: z.string().trim().min(1).optional(),
  domain_type: z.string().trim().min(1).optional(),
  verification_status: z.string().trim().min(1).optional(),
  verification_token_hash: z.string().trim().nullable().optional(),
  verified_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one college domains field must be provided",
});

const listCollegeDomainsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateCollegeDomainsInput = z.input<typeof collegeDomainsFieldsSchema>;
export type UpdateCollegeDomainsInput = z.input<typeof updateCollegeDomainsSchema>;
export type ListCollegeDomainsOptions = z.input<typeof listCollegeDomainsSchema>;
export type CollegeDomains = Selectable<CollegeDomainsTable>;

export class CollegeDomainsNotFoundError extends Error {
  constructor(id: string) {
    super(`college_domains record '${id}' was not found`);
    this.name = "CollegeDomainsNotFoundError";
  }
}

export function createCollegeDomainsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateCollegeDomainsInput): Promise<CollegeDomains> {
      const record = collegeDomainsFieldsSchema.parse(input);
      const values: Insertable<CollegeDomainsTable> = {
        college_id: record.college_id,
        domain: record.domain,
        domain_type: record.domain_type,
        verification_status: record.verification_status,
        verification_token_hash: record.verification_token_hash,
        verified_at: record.verified_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("college_domains").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<CollegeDomains> {
      const record = await db.selectFrom("college_domains").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new CollegeDomainsNotFoundError(id);
      return record;
    },

    async list(options: ListCollegeDomainsOptions = {}): Promise<CollegeDomains[]> {
      const { limit, offset } = listCollegeDomainsSchema.parse(options);
      return db.selectFrom("college_domains").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateCollegeDomainsInput): Promise<CollegeDomains> {
      const record = updateCollegeDomainsSchema.parse(input);
      const changes: Updateable<CollegeDomainsTable> = {
        ...(record.domain === undefined ? {} : { domain: record.domain }),
        ...(record.domain_type === undefined ? {} : { domain_type: record.domain_type }),
        ...(record.verification_status === undefined ? {} : { verification_status: record.verification_status }),
        ...(record.verification_token_hash === undefined ? {} : { verification_token_hash: record.verification_token_hash }),
        ...(record.verified_at === undefined ? {} : { verified_at: record.verified_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("college_domains").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new CollegeDomainsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<CollegeDomains> {
      throw new Error("college_domains records cannot be hard-deleted");
      
    },
  };
}
