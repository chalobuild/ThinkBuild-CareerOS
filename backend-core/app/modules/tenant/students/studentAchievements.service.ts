import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentAchievementsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentAchievementsFieldsSchema = z.object({
  student_id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  awarded_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentAchievementsSchema = z.object({
  student_id: z.string().optional(),
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  awarded_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student achievements field must be provided",
});

export type CreateStudentAchievementsInput = z.input<typeof studentAchievementsFieldsSchema>;
export type UpdateStudentAchievementsInput = z.input<typeof updateStudentAchievementsSchema>;
export type StudentAchievements = Selectable<StudentAchievementsTable>;
export type ListStudentAchievementsOptions = { limit?: number; offset?: number };

export class StudentAchievementsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_achievements record '${id}' was not found`);
    this.name = "StudentAchievementsNotFoundError";
  }
}

export function createStudentAchievementsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_achievements", {
    createSchema: studentAchievementsFieldsSchema,
    updateSchema: updateStudentAchievementsSchema,
    createFields: ["student_id", "title", "description", "awarded_on", "verification_status"],
    updateFields: ["student_id", "title", "description", "awarded_on", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentAchievementsNotFoundError(id),
  });
}
