import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, MfaMethodsTable } from "../../../database";

const mfaMethodsFieldsSchema = z.object({
  identity_id: z.uuid(),
  method_type: z.string().trim().min(1),
  encrypted_secret_ref: z.string().trim().nullable(),
  credential_metadata: z.json().transform((value) => JSON.stringify(value)).optional(),
  is_primary: z.boolean().optional(),
  status: z.string().trim().min(1).optional(),
  verified_at: z.coerce.date().nullable(),
  last_used_at: z.coerce.date().nullable(),
}).strict();
const updateMfaMethodsSchema = z.object({
  is_primary: z.boolean().optional(),
  status: z.string().trim().min(1).optional(),
  verified_at: z.coerce.date().nullable().optional(),
  last_used_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one mfa methods field must be provided",
});

const listMfaMethodsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateMfaMethodsInput = z.input<typeof mfaMethodsFieldsSchema>;
export type UpdateMfaMethodsInput = z.input<typeof updateMfaMethodsSchema>;
export type ListMfaMethodsOptions = z.input<typeof listMfaMethodsSchema>;
export type MfaMethods = Selectable<MfaMethodsTable>;

export class MfaMethodsNotFoundError extends Error {
  constructor(id: string) {
    super(`mfa_methods record '${id}' was not found`);
    this.name = "MfaMethodsNotFoundError";
  }
}

export function createMfaMethodsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateMfaMethodsInput): Promise<MfaMethods> {
      const record = mfaMethodsFieldsSchema.parse(input);
      const values: Insertable<MfaMethodsTable> = {
        identity_id: record.identity_id,
        method_type: record.method_type,
        encrypted_secret_ref: record.encrypted_secret_ref,
        credential_metadata: record.credential_metadata,
        is_primary: record.is_primary,
        status: record.status,
        verified_at: record.verified_at,
        last_used_at: record.last_used_at,
      };
      return db.insertInto("mfa_methods").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<MfaMethods> {
      const record = await db.selectFrom("mfa_methods").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new MfaMethodsNotFoundError(id);
      return record;
    },

    async list(options: ListMfaMethodsOptions = {}): Promise<MfaMethods[]> {
      const { limit, offset } = listMfaMethodsSchema.parse(options);
      return db.selectFrom("mfa_methods").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateMfaMethodsInput): Promise<MfaMethods> {
      const record = updateMfaMethodsSchema.parse(input);
      const changes: Updateable<MfaMethodsTable> = {
        ...(record.is_primary === undefined ? {} : { is_primary: record.is_primary }),
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.verified_at === undefined ? {} : { verified_at: record.verified_at }),
        ...(record.last_used_at === undefined ? {} : { last_used_at: record.last_used_at }),
        
      };
      const updated = await db.updateTable("mfa_methods").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new MfaMethodsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<MfaMethods> {
      throw new Error("mfa_methods records cannot be hard-deleted");
      
    },
  };
}
