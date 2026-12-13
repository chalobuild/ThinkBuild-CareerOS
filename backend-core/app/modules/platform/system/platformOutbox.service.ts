import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, PlatformOutboxTable } from "../../../database";

const platformOutboxFieldsSchema = z.object({
  event_type: z.string().trim().min(1),
  aggregate_id: z.string().trim().min(1),
  idempotency_key: z.string().trim().min(1),
  payload: z.json().transform((value) => JSON.stringify(value)),
  status: z.string().trim().min(1).optional(),
  attempts: z.number().int().optional(),
  available_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable(),
  processed_at: z.coerce.date().nullable(),
}).strict();
const updatePlatformOutboxSchema = z.object({
  status: z.string().trim().min(1).optional(),
  attempts: z.number().int().optional(),
  available_at: z.coerce.date().optional(),
  lease_expires_at: z.coerce.date().nullable().optional(),
  processed_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one platform outbox field must be provided",
});

const listPlatformOutboxSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreatePlatformOutboxInput = z.input<typeof platformOutboxFieldsSchema>;
export type UpdatePlatformOutboxInput = z.input<typeof updatePlatformOutboxSchema>;
export type ListPlatformOutboxOptions = z.input<typeof listPlatformOutboxSchema>;
export type PlatformOutbox = Selectable<PlatformOutboxTable>;

export class PlatformOutboxNotFoundError extends Error {
  constructor(id: string) {
    super(`platform_outbox record '${id}' was not found`);
    this.name = "PlatformOutboxNotFoundError";
  }
}

export function createPlatformOutboxService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreatePlatformOutboxInput): Promise<PlatformOutbox> {
      const record = platformOutboxFieldsSchema.parse(input);
      const values: Insertable<PlatformOutboxTable> = {
        event_type: record.event_type,
        aggregate_id: record.aggregate_id,
        idempotency_key: record.idempotency_key,
        payload: record.payload,
        status: record.status,
        attempts: record.attempts,
        available_at: record.available_at,
        lease_expires_at: record.lease_expires_at,
        processed_at: record.processed_at,
      };
      return db.insertInto("platform_outbox").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<PlatformOutbox> {
      const record = await db.selectFrom("platform_outbox").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new PlatformOutboxNotFoundError(id);
      return record;
    },

    async list(options: ListPlatformOutboxOptions = {}): Promise<PlatformOutbox[]> {
      const { limit, offset } = listPlatformOutboxSchema.parse(options);
      return db.selectFrom("platform_outbox").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdatePlatformOutboxInput): Promise<PlatformOutbox> {
      const record = updatePlatformOutboxSchema.parse(input);
      const changes: Updateable<PlatformOutboxTable> = {
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.attempts === undefined ? {} : { attempts: record.attempts }),
        ...(record.available_at === undefined ? {} : { available_at: record.available_at }),
        ...(record.lease_expires_at === undefined ? {} : { lease_expires_at: record.lease_expires_at }),
        ...(record.processed_at === undefined ? {} : { processed_at: record.processed_at }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("platform_outbox").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new PlatformOutboxNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<PlatformOutbox> {
      throw new Error("platform_outbox records cannot be hard-deleted");
      
    },
  };
}
