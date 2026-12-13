import { sql, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase } from "../../database";

export type TenantIdTableName = {
  [Table in keyof TenantDatabase]: "id" extends keyof Selectable<
    TenantDatabase[Table]
  >
    ? Table
    : never;
}[keyof TenantDatabase];

type TableRow<Table extends TenantIdTableName> = Selectable<
  TenantDatabase[Table]
>;

export type TenantDeletePolicy =
  | { kind: "soft"; field: "deleted_at" }
  | { kind: "hard" }
  | { kind: "disabled" };

export type TenantIdTablePolicy<
  CreateSchema extends z.ZodType,
  UpdateSchema extends z.ZodType,
> = {
  createSchema: CreateSchema;
  updateSchema: UpdateSchema;
  createFields: readonly string[];
  updateFields: readonly string[];
  deletePolicy: TenantDeletePolicy;
  immutable?: boolean;
  hasUpdatedAt: boolean;
  notFoundError: (id: string) => Error;
};

function assertPlainObject(value: unknown, operation: string): asserts value is Record<string, unknown> {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new Error(`${operation} input must be a plain object`);
  }
}

function assertAllowedFields(
  value: Record<string, unknown>,
  allowedFields: readonly string[],
  operation: string,
): void {
  const keys = Object.keys(value);
  if (keys.length === 0) {
    throw new Error(`${operation} requires at least one field`);
  }

  const unsupported = keys.filter((key) => !allowedFields.includes(key));
  if (unsupported.length > 0) {
    throw new Error(
      `${operation} contains unsupported fields: ${unsupported.join(", ")}`,
    );
  }
}

function assertNoUndefinedFields(
  value: Record<string, unknown>,
  operation: string,
): void {
  const undefinedFields = Object.entries(value)
    .filter(([, fieldValue]) => fieldValue === undefined)
    .map(([key]) => key);
  if (undefinedFields.length > 0) {
    throw new Error(
      `${operation} contains undefined fields: ${undefinedFields.join(", ")}`,
    );
  }
}

export function createTenantIdTableService<
  Table extends TenantIdTableName,
  CreateSchema extends z.ZodType,
  UpdateSchema extends z.ZodType,
>(
  db: Kysely<TenantDatabase>,
  table: Table,
  policy: TenantIdTablePolicy<CreateSchema, UpdateSchema>,
) {
  return {
    async create(input: z.input<CreateSchema>): Promise<TableRow<Table>> {
      const parsed = policy.createSchema.parse(input);
      assertPlainObject(parsed, `Create ${table}`);
      assertAllowedFields(parsed, policy.createFields, `Create ${table}`);
      assertNoUndefinedFields(parsed, `Create ${table}`);
      const entries = Object.entries(parsed);
      const result = await sql<TableRow<Table>>`
        insert into ${sql.table(table)}
          (${sql.join(entries.map(([field]) => sql.ref(field)))})
        values (${sql.join(entries.map(([, value]) => sql`${value}`))})
        returning *
      `.execute(db);
      const row = result.rows[0];
      if (!row) {
        throw new Error(`Create ${table} returned no row`);
      }
      return row;
    },

    async getById(id: string): Promise<TableRow<Table>> {
      const activeFilter =
        policy.deletePolicy.kind === "soft"
          ? sql`and ${sql.ref(policy.deletePolicy.field)} is null`
          : sql``;
      const result = await sql<TableRow<Table>>`
        select * from ${sql.table(table)}
        where id = ${id} ${activeFilter}
        limit 1
      `.execute(db);
      const row = result.rows[0];

      if (!row) {
        throw policy.notFoundError(id);
      }

      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<
      TableRow<Table>[]
    > {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("limit must be an integer between 1 and 100");
      }
      if (!Number.isInteger(offset) || offset < 0) {
        throw new Error("offset must be a non-negative integer");
      }

      const result = await sql<TableRow<Table>>`
        select * from ${sql.table(table)}
        ${policy.deletePolicy.kind === "soft"
          ? sql`where ${sql.ref(policy.deletePolicy.field)} is null`
          : sql``}
        order by id
        limit ${limit} offset ${offset}
      `.execute(db);
      return result.rows;
    },

    async update(
      id: string,
      input: z.input<UpdateSchema>,
    ): Promise<TableRow<Table>> {
      if (policy.immutable) {
        throw new Error(`${table} records are immutable`);
      }
      const parsed = policy.updateSchema.parse(input);
      assertPlainObject(parsed, `Update ${table}`);
      assertAllowedFields(parsed, policy.updateFields, `Update ${table}`);
      assertNoUndefinedFields(parsed, `Update ${table}`);
      const changes: Record<string, unknown> = {
        ...parsed,
        ...(policy.hasUpdatedAt ? { updated_at: new Date() } : {}),
      };
      const entries = Object.entries(changes);
      const activeFilter =
        policy.deletePolicy.kind === "soft"
          ? sql`and ${sql.ref(policy.deletePolicy.field)} is null`
          : sql``;
      const result = await sql<TableRow<Table>>`
        update ${sql.table(table)}
        set ${sql.join(entries.map(([field, value]) => sql`${sql.ref(field)} = ${value}`))}
        where id = ${id} ${activeFilter}
        returning *
      `.execute(db);
      const updated = result.rows[0];

      if (!updated) {
        throw policy.notFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<TableRow<Table>> {
      if (policy.deletePolicy.kind === "disabled") {
        throw new Error(`${table} records cannot be deleted`);
      }

      if (policy.deletePolicy.kind === "soft") {
        const deletedAt = new Date();
        const updatedAtSet = policy.hasUpdatedAt
          ? sql`, updated_at = ${deletedAt}`
          : sql``;
        const result = await sql<TableRow<Table>>`
          update ${sql.table(table)}
          set ${sql.ref(policy.deletePolicy.field)} = ${deletedAt}${updatedAtSet}
          where id = ${id}
            and ${sql.ref(policy.deletePolicy.field)} is null
          returning *
        `.execute(db);
        const deleted = result.rows[0];

        if (!deleted) {
          const current = await sql<TableRow<Table>>`
            select * from ${sql.table(table)} where id = ${id} limit 1
          `.execute(db);
          const existing = current.rows[0];
          if (!existing) {
            throw policy.notFoundError(id);
          }
          return existing;
        }

        return deleted;
      }

      const result = await sql<TableRow<Table>>`
        delete from ${sql.table(table)} where id = ${id} returning *
      `.execute(db);
      const deleted = result.rows[0];

      if (!deleted) {
        throw policy.notFoundError(id);
      }

      return deleted;
    },
  };
}
