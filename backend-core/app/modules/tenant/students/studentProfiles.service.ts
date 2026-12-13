import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentProfilesTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentProfilesFieldsSchema = z.object({
  user_id: z.string(),
  enrollment_number: z.string(),
  degree: z.string().nullable(),
  graduation_year: z.number().int().nullable(),
  headline: z.string().nullable(),
  bio: z.string().nullable(),
  profile_version: z.union([z.string(), z.bigint()]).optional(),
  status: z.string().optional(),
}).strict();
const updateStudentProfilesSchema = z.object({
  user_id: z.string().optional(),
  enrollment_number: z.string().optional(),
  degree: z.string().nullable().optional(),
  graduation_year: z.number().int().nullable().optional(),
  headline: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  profile_version: z.union([z.string(), z.bigint()]).optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student profiles field must be provided",
});

export type CreateStudentProfilesInput = z.input<typeof studentProfilesFieldsSchema>;
export type UpdateStudentProfilesInput = z.input<typeof updateStudentProfilesSchema>;
export type StudentProfiles = Selectable<StudentProfilesTable>;
export type ListStudentProfilesOptions = { limit?: number; offset?: number };

export class StudentProfilesNotFoundError extends Error {
  constructor(id: string) {
    super(`student_profiles record '${id}' was not found`);
    this.name = "StudentProfilesNotFoundError";
  }
}

export function createStudentProfilesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_profiles", {
    createSchema: studentProfilesFieldsSchema,
    updateSchema: updateStudentProfilesSchema,
    createFields: ["user_id", "enrollment_number", "degree", "graduation_year", "headline", "bio", "profile_version", "status"],
    updateFields: ["user_id", "enrollment_number", "degree", "graduation_year", "headline", "bio", "profile_version", "status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentProfilesNotFoundError(id),
  });
}
