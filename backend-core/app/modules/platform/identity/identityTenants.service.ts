import {
  sql,
  type Insertable,
  type Kysely,
  type Selectable,
} from "kysely";
import { z } from "zod";

import type { IdentityTenantsTable, PlatformDatabase } from "../../../database";

const identityTenantsFieldSchema = z.object({
  identity_id: z.uuid(),
  college_id: z.uuid(),
  tenant_user_id: z.uuid(),
  status: z.string().trim().min(1).max(50).optional(),
});

const updateIdentityTenantSchema = identityTenantsFieldSchema
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: "At least one identity tenant field must be provided",
  });

const listIdentityTenantsSchema = z.object({
  identity_id: z.uuid().optional(),
  college_id: z.uuid().optional(),
  status: z.string().trim().min(1).max(50).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateIdentityTenantInput = z.infer<
  typeof identityTenantsFieldSchema
>;
export type UpdateIdentityTenantInput = z.infer<
  typeof updateIdentityTenantSchema
>;
export type ListIdentityTenantsOptions = z.input<
  typeof listIdentityTenantsSchema
>;
export type IdentityTenant = Selectable<IdentityTenantsTable>;

export class IdentityTenantNotFoundError extends Error {
  constructor(id: string) {
    super(`Identity tenant '${id}' was not found`);
    this.name = "IdentityTenantNotFoundError";
  }
}

export function createIdentityTenantsService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateIdentityTenantInput): Promise<IdentityTenant> {
      const membership = identityTenantsFieldSchema.parse(input);
      const values: Insertable<IdentityTenantsTable> = {
        identity_id: membership.identity_id,
        college_id: membership.college_id,
        tenant_user_id: membership.tenant_user_id,
        ...(membership.status === undefined
          ? {}
          : { status: membership.status }),
      };

      return db
        .insertInto("identity_tenants")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<IdentityTenant> {
      const membership = await db
        .selectFrom("identity_tenants")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!membership) {
        throw new IdentityTenantNotFoundError(id);
      }

      return membership;
    },

    async list(
      options: ListIdentityTenantsOptions = {},
    ): Promise<IdentityTenant[]> {
      const { identity_id, college_id, status, limit, offset } =
        listIdentityTenantsSchema.parse(options);
      let query = db.selectFrom("identity_tenants").selectAll();

      if (identity_id !== undefined) {
        query = query.where("identity_id", "=", identity_id);
      }
      if (college_id !== undefined) {
        query = query.where("college_id", "=", college_id);
      }
      if (status !== undefined) {
        query = query.where("status", "=", status);
      }

      return query
        .orderBy("created_at")
        .orderBy("id")
        .limit(limit)
        .offset(offset)
        .execute();
    },

    async update(
      id: string,
      input: UpdateIdentityTenantInput,
    ): Promise<IdentityTenant> {
      const membership = updateIdentityTenantSchema.parse(input);
      const updated = await db
        .updateTable("identity_tenants")
        .set((eb) => ({
          ...(membership.identity_id === undefined
            ? {}
            : { identity_id: membership.identity_id }),
          ...(membership.college_id === undefined
            ? {}
            : { college_id: membership.college_id }),
          ...(membership.tenant_user_id === undefined
            ? {}
            : { tenant_user_id: membership.tenant_user_id }),
          ...(membership.status === undefined
            ? {}
            : { status: membership.status }),
          membership_version: sql<string>`${eb.ref("membership_version")} + 1`,
          updated_at: new Date(),
        }))
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new IdentityTenantNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<IdentityTenant> {
      const revoked = await db
        .updateTable("identity_tenants")
        .set((eb) => ({
          status: "revoked",
          membership_version: sql<string>`${eb.ref("membership_version")} + 1`,
          updated_at: new Date(),
        }))
        .where("id", "=", id)
        .where("status", "!=", "revoked")
        .returningAll()
        .executeTakeFirst();

      if (revoked) {
        return revoked;
      }

      const current = await db
        .selectFrom("identity_tenants")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!current) {
        throw new IdentityTenantNotFoundError(id);
      }

      return current;
    },
  };
}
