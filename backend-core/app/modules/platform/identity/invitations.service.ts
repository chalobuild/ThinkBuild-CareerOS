import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, InvitationsTable } from "../../../database";

const invitationsFieldsSchema = z.object({
  college_id: z.uuid(),
  invited_by: z.string().trim().nullable(),
  accepted_by: z.string().trim().nullable(),
  invited_identity_id: z.uuid().nullable(),
  tenant_invitation_id: z.uuid(),
  invitation_type: z.string().trim().min(1),
  email_lookup_hmac: z.string().trim().min(1),
  hmac_key_version: z.number().int(),
  token_hash: z.string().trim().min(1),
  status: z.string().trim().min(1).optional(),
  expires_at: z.coerce.date(),
  accepted_at: z.coerce.date().nullable(),
  revoked_at: z.coerce.date().nullable(),
}).strict();
const updateInvitationsSchema = z.object({
  accepted_by: z.string().trim().nullable().optional(),
  status: z.string().trim().min(1).optional(),
  accepted_at: z.coerce.date().nullable().optional(),
  revoked_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one invitations field must be provided",
});

const listInvitationsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateInvitationsInput = z.input<typeof invitationsFieldsSchema>;
export type UpdateInvitationsInput = z.input<typeof updateInvitationsSchema>;
export type ListInvitationsOptions = z.input<typeof listInvitationsSchema>;
export type Invitations = Selectable<InvitationsTable>;

export class InvitationsNotFoundError extends Error {
  constructor(id: string) {
    super(`invitations record '${id}' was not found`);
    this.name = "InvitationsNotFoundError";
  }
}

export function createInvitationsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateInvitationsInput): Promise<Invitations> {
      const record = invitationsFieldsSchema.parse(input);
      const values: Insertable<InvitationsTable> = {
        college_id: record.college_id,
        invited_by: record.invited_by,
        accepted_by: record.accepted_by,
        invited_identity_id: record.invited_identity_id,
        tenant_invitation_id: record.tenant_invitation_id,
        invitation_type: record.invitation_type,
        email_lookup_hmac: record.email_lookup_hmac,
        hmac_key_version: record.hmac_key_version,
        token_hash: record.token_hash,
        status: record.status,
        expires_at: record.expires_at,
        accepted_at: record.accepted_at,
        revoked_at: record.revoked_at,
      };
      return db.insertInto("invitations").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<Invitations> {
      const record = await db.selectFrom("invitations").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new InvitationsNotFoundError(id);
      return record;
    },

    async list(options: ListInvitationsOptions = {}): Promise<Invitations[]> {
      const { limit, offset } = listInvitationsSchema.parse(options);
      return db.selectFrom("invitations").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateInvitationsInput): Promise<Invitations> {
      const record = updateInvitationsSchema.parse(input);
      const changes: Updateable<InvitationsTable> = {
        ...(record.accepted_by === undefined ? {} : { accepted_by: record.accepted_by }),
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.accepted_at === undefined ? {} : { accepted_at: record.accepted_at }),
        ...(record.revoked_at === undefined ? {} : { revoked_at: record.revoked_at }),
        
      };
      const updated = await db.updateTable("invitations").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new InvitationsNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<Invitations> {
      throw new Error("invitations records cannot be hard-deleted");
      
    },
  };
}
