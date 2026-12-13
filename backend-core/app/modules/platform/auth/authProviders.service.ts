import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, AuthProvidersTable } from "../../../database";

const authProvidersFieldsSchema = z.object({
  college_id: z.uuid().nullable(),
  provider_type: z.string().trim().min(1),
  provider_code: z.string().trim().min(1),
  issuer: z.string().trim().min(1),
  client_id: z.string().trim().min(1),
  client_secret_ref: z.string().trim().nullable(),
  redirect_uri: z.string().trim().min(1),
  status: z.string().trim().min(1).optional(),
  configuration: z.json().transform((value) => JSON.stringify(value)).optional(),
}).strict();
const updateAuthProvidersSchema = z.object({
  client_secret_ref: z.string().trim().nullable().optional(),
  redirect_uri: z.string().trim().min(1).optional(),
  status: z.string().trim().min(1).optional(),
  configuration: z.json().transform((value) => JSON.stringify(value)).optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one auth providers field must be provided",
});

const listAuthProvidersSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateAuthProvidersInput = z.input<typeof authProvidersFieldsSchema>;
export type UpdateAuthProvidersInput = z.input<typeof updateAuthProvidersSchema>;
export type ListAuthProvidersOptions = z.input<typeof listAuthProvidersSchema>;
export type AuthProviders = Selectable<AuthProvidersTable>;

export class AuthProvidersNotFoundError extends Error {
  constructor(id: string) {
    super(`auth_providers record '${id}' was not found`);
    this.name = "AuthProvidersNotFoundError";
  }
}

export function createAuthProvidersService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateAuthProvidersInput): Promise<AuthProviders> {
      const record = authProvidersFieldsSchema.parse(input);
      const values: Insertable<AuthProvidersTable> = {
        college_id: record.college_id,
        provider_type: record.provider_type,
        provider_code: record.provider_code,
        issuer: record.issuer,
        client_id: record.client_id,
        client_secret_ref: record.client_secret_ref,
        redirect_uri: record.redirect_uri,
        status: record.status,
        configuration: record.configuration,
      };
      return db.insertInto("auth_providers").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<AuthProviders> {
      const record = await db.selectFrom("auth_providers").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new AuthProvidersNotFoundError(id);
      return record;
    },

    async list(options: ListAuthProvidersOptions = {}): Promise<AuthProviders[]> {
      const { limit, offset } = listAuthProvidersSchema.parse(options);
      return db.selectFrom("auth_providers").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateAuthProvidersInput): Promise<AuthProviders> {
      const record = updateAuthProvidersSchema.parse(input);
      const changes: Updateable<AuthProvidersTable> = {
        ...(record.client_secret_ref === undefined ? {} : { client_secret_ref: record.client_secret_ref }),
        ...(record.redirect_uri === undefined ? {} : { redirect_uri: record.redirect_uri }),
        ...(record.status === undefined ? {} : { status: record.status }),
        ...(record.configuration === undefined ? {} : { configuration: record.configuration }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("auth_providers").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new AuthProvidersNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<AuthProviders> {
      throw new Error("auth_providers records cannot be hard-deleted");
      
    },
  };
}
