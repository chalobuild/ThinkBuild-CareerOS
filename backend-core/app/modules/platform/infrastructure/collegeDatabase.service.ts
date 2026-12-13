import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type {
  CollegeDatabasesTable,
  PlatformDatabase,
} from "../../../database";

const collegeDatabaseFieldsSchema = z.object({
  college_id: z.uuid(),
  cluster_id: z.uuid(),
  database_name: z.string().trim().min(1).max(255),
  credentials_secret_ref: z.string().trim().min(1).max(1024),
  schema_version: z.string().trim().min(1).max(100).nullable().optional(),
  target_schema_version: z.string().trim().min(1).max(100),
  migration_status: z.string().trim().min(1).max(50).optional(),
  status: z.string().trim().min(1).max(50).optional(),
  provisioned_at: z.coerce.date().nullable().optional(),
  last_migrated_at: z.coerce.date().nullable().optional(),
});

const updateCollegeDatabaseSchema = collegeDatabaseFieldsSchema
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: "At least one college database field must be provided",
  });

const listCollegeDatabasesSchema = z.object({
  college_id: z.uuid().optional(),
  cluster_id: z.uuid().optional(),
  migration_status: z.string().trim().min(1).max(50).optional(),
  status: z.string().trim().min(1).max(50).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateCollegeDatabaseInput = z.infer<
  typeof collegeDatabaseFieldsSchema
>;
export type UpdateCollegeDatabaseInput = z.infer<
  typeof updateCollegeDatabaseSchema
>;
export type ListCollegeDatabasesOptions = z.input<
  typeof listCollegeDatabasesSchema
>;
export type CollegeDatabase = Selectable<CollegeDatabasesTable>;

export class CollegeDatabaseNotFoundError extends Error {
  constructor(id: string) {
    super(`College database '${id}' was not found`);
    this.name = "CollegeDatabaseNotFoundError";
  }
}

export function createCollegeDatabaseService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateCollegeDatabaseInput): Promise<CollegeDatabase> {
      const database = collegeDatabaseFieldsSchema.parse(input);
      const values: Insertable<CollegeDatabasesTable> = {
        college_id: database.college_id,
        cluster_id: database.cluster_id,
        database_name: database.database_name,
        credentials_secret_ref: database.credentials_secret_ref,
        target_schema_version: database.target_schema_version,
        ...(database.schema_version === undefined
          ? {}
          : { schema_version: database.schema_version }),
        ...(database.migration_status === undefined
          ? {}
          : { migration_status: database.migration_status }),
        ...(database.status === undefined ? {} : { status: database.status }),
        ...(database.provisioned_at === undefined
          ? {}
          : { provisioned_at: database.provisioned_at }),
        ...(database.last_migrated_at === undefined
          ? {}
          : { last_migrated_at: database.last_migrated_at }),
      };

      return db
        .insertInto("college_databases")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<CollegeDatabase> {
      const database = await db
        .selectFrom("college_databases")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!database) {
        throw new CollegeDatabaseNotFoundError(id);
      }

      return database;
    },

    async list(
      options: ListCollegeDatabasesOptions = {},
    ): Promise<CollegeDatabase[]> {
      const {
        college_id,
        cluster_id,
        migration_status,
        status,
        limit,
        offset,
      } = listCollegeDatabasesSchema.parse(options);
      let query = db.selectFrom("college_databases").selectAll();

      if (college_id !== undefined) {
        query = query.where("college_id", "=", college_id);
      }
      if (cluster_id !== undefined) {
        query = query.where("cluster_id", "=", cluster_id);
      }
      if (migration_status !== undefined) {
        query = query.where("migration_status", "=", migration_status);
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
      input: UpdateCollegeDatabaseInput,
    ): Promise<CollegeDatabase> {
      const database = updateCollegeDatabaseSchema.parse(input);
      const changes: Updateable<CollegeDatabasesTable> = {
        ...(database.college_id === undefined
          ? {}
          : { college_id: database.college_id }),
        ...(database.cluster_id === undefined
          ? {}
          : { cluster_id: database.cluster_id }),
        ...(database.database_name === undefined
          ? {}
          : { database_name: database.database_name }),
        ...(database.credentials_secret_ref === undefined
          ? {}
          : { credentials_secret_ref: database.credentials_secret_ref }),
        ...(database.schema_version === undefined
          ? {}
          : { schema_version: database.schema_version }),
        ...(database.target_schema_version === undefined
          ? {}
          : { target_schema_version: database.target_schema_version }),
        ...(database.migration_status === undefined
          ? {}
          : { migration_status: database.migration_status }),
        ...(database.status === undefined ? {} : { status: database.status }),
        ...(database.provisioned_at === undefined
          ? {}
          : { provisioned_at: database.provisioned_at }),
        ...(database.last_migrated_at === undefined
          ? {}
          : { last_migrated_at: database.last_migrated_at }),
        updated_at: new Date(),
      };

      const updated = await db
        .updateTable("college_databases")
        .set(changes)
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new CollegeDatabaseNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<CollegeDatabase> {
      const deleted = await db
        .updateTable("college_databases")
        .set({
          status: "decommissioned",
          updated_at: new Date(),
        })
        .where("id", "=", id)
        .where("status", "!=", "decommissioned")
        .returningAll()
        .executeTakeFirst();

      if (deleted) {
        return deleted;
      }

      const current = await db
        .selectFrom("college_databases")
        .selectAll()
        .where("id", "=", id)
        .executeTakeFirst();

      if (!current) {
        throw new CollegeDatabaseNotFoundError(id);
      }

      return current;
    },
  };
}