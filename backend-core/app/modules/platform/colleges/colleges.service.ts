import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { CollegesTable, PlatformDatabase } from "../../../database";

const collegeFieldsSchema = z.object({
  college_code: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(255),
  slug: z.string().trim().min(1).max(255),
  status: z.string().trim().min(1).max(50).optional(),
  metadata: z.json().optional(),
  official_domain: z.string().trim().min(1).max(255),
});

const updateCollegeSchema = collegeFieldsSchema
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, {
    message: "At least one college field must be provided",
  });

const listCollegesSchema = z.object({
  status: z.string().trim().min(1).max(50).optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateCollegeInput = z.infer<typeof collegeFieldsSchema>;
export type UpdateCollegeInput = z.infer<typeof updateCollegeSchema>;
export type ListCollegesOptions = z.input<typeof listCollegesSchema>;
export type College = Selectable<CollegesTable>;

export class CollegeNotFoundError extends Error {
  constructor(id: string) {
    super(`College '${id}' was not found`);
    this.name = "CollegeNotFoundError";
  }
}

export function createCollegesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateCollegeInput): Promise<College> {
      const college = collegeFieldsSchema.parse(input);
      const values: Insertable<CollegesTable> = {
        college_code: college.college_code,
        name: college.name,
        official_domain: college.official_domain,
        slug: college.slug,
        ...(college.status === undefined ? {} : { status: college.status }),
        ...(college.metadata === undefined
          ? {}
          : { metadata: JSON.stringify(college.metadata) }),
      };

      return db
        .insertInto("colleges")
        .values(values)
        .returningAll()
        .executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<College> {
      const college = await db
        .selectFrom("colleges")
        .selectAll()
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .executeTakeFirst();

      if (!college) {
        throw new CollegeNotFoundError(id);
      }

      return college;
    },

    async list(options: ListCollegesOptions = {}): Promise<College[]> {
      const { status, limit, offset } = listCollegesSchema.parse(options);
      let query = db
        .selectFrom("colleges")
        .selectAll()
        .where("deleted_at", "is", null);

      if (status !== undefined) {
        query = query.where("status", "=", status);
      }

      return query
        .orderBy("name")
        .orderBy("id")
        .limit(limit)
        .offset(offset)
        .execute();
    },

    async update(id: string, input: UpdateCollegeInput): Promise<College> {
      const college = updateCollegeSchema.parse(input);
      const updatedAt = new Date();
      const changes: Updateable<CollegesTable> = {
        ...(college.college_code === undefined
          ? {}
          : { college_code: college.college_code }),
          ...(college.official_domain === undefined ? {} : { official_domain: college.official_domain }),
        ...(college.name === undefined ? {} : { name: college.name }),
        ...(college.slug === undefined ? {} : { slug: college.slug }),  
        ...(college.status === undefined ? {} : { status: college.status }),
        ...(college.metadata === undefined
          ? {}
          : { metadata: JSON.stringify(college.metadata) }),
        updated_at: updatedAt,
      };

      const updated = await db
        .updateTable("colleges")
        .set(changes)
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new CollegeNotFoundError(id);
      }

      return updated;
    },

    async delete(id: string): Promise<College> {
      const deletedAt = new Date();
      const deleted = await db
        .updateTable("colleges")
        .set({
          deleted_at: deletedAt,
          updated_at: deletedAt,
        })
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .returningAll()
        .executeTakeFirst();

      if (!deleted) {
        throw new CollegeNotFoundError(id);
      }

      return deleted;
    },
  };
}
