import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, MfaRecoveryCodesTable } from "../../../database";

const mfaRecoveryCodesFieldsSchema = z.object({
  identity_id: z.uuid(),
  code_hash: z.string().trim().min(1),
  used_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateMfaRecoveryCodesSchema = z.object({
  used_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one mfa recovery codes field must be provided",
});

const listMfaRecoveryCodesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateMfaRecoveryCodesInput = z.input<typeof mfaRecoveryCodesFieldsSchema>;
export type UpdateMfaRecoveryCodesInput = z.input<typeof updateMfaRecoveryCodesSchema>;
export type ListMfaRecoveryCodesOptions = z.input<typeof listMfaRecoveryCodesSchema>;
export type MfaRecoveryCodes = Selectable<MfaRecoveryCodesTable>;

export class MfaRecoveryCodesNotFoundError extends Error {
  constructor(id: string) {
    super(`mfa_recovery_codes record '${id}' was not found`);
    this.name = "MfaRecoveryCodesNotFoundError";
  }
}

export function createMfaRecoveryCodesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateMfaRecoveryCodesInput): Promise<MfaRecoveryCodes> {
      const record = mfaRecoveryCodesFieldsSchema.parse(input);
      const values: Insertable<MfaRecoveryCodesTable> = {
        identity_id: record.identity_id,
        code_hash: record.code_hash,
        used_at: record.used_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("mfa_recovery_codes").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<MfaRecoveryCodes> {
      const record = await db.selectFrom("mfa_recovery_codes").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new MfaRecoveryCodesNotFoundError(id);
      return record;
    },

    async list(options: ListMfaRecoveryCodesOptions = {}): Promise<MfaRecoveryCodes[]> {
      const { limit, offset } = listMfaRecoveryCodesSchema.parse(options);
      return db.selectFrom("mfa_recovery_codes").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateMfaRecoveryCodesInput): Promise<MfaRecoveryCodes> {
      const record = updateMfaRecoveryCodesSchema.parse(input);
      const changes: Updateable<MfaRecoveryCodesTable> = {
        ...(record.used_at === undefined ? {} : { used_at: record.used_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        
      };
      const updated = await db.updateTable("mfa_recovery_codes").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new MfaRecoveryCodesNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<MfaRecoveryCodes> {
      throw new Error("mfa_recovery_codes records cannot be hard-deleted");
      
    },
  };
}
