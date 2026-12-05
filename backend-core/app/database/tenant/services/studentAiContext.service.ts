import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentAiContextTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentAiContextFieldsSchema = z.object({
  student_id: z.string(),
  academic_summary: z.json().optional(),
  verified_skills: z.json().optional(),
  assessment_summary: z.json().optional(),
  project_summary: z.json().optional(),
  experience_summary: z.json().optional(),
  career_preferences: z.json().optional(),
  intelligence_summary: z.string().nullable(),
  profile_version: z.union([z.string(), z.bigint()]),
  context_version: z.union([z.string(), z.bigint()]).optional(),
  needs_refresh: z.boolean().optional(),
  generated_at: z.coerce.date().nullable().optional(),
}).strict();
const updateStudentAiContextSchema = z.object({
  student_id: z.string().optional(),
  academic_summary: z.json().optional(),
  verified_skills: z.json().optional(),
  assessment_summary: z.json().optional(),
  project_summary: z.json().optional(),
  experience_summary: z.json().optional(),
  career_preferences: z.json().optional(),
  intelligence_summary: z.string().nullable().optional(),
  profile_version: z.union([z.string(), z.bigint()]).optional(),
  context_version: z.union([z.string(), z.bigint()]).optional(),
  needs_refresh: z.boolean().optional(),
  generated_at: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student ai context field must be provided",
});

export type CreateStudentAiContextInput = z.input<typeof studentAiContextFieldsSchema>;
export type UpdateStudentAiContextInput = z.input<typeof updateStudentAiContextSchema>;
export type StudentAiContext = Selectable<StudentAiContextTable>;
export type ListStudentAiContextOptions = { limit?: number; offset?: number };

export class StudentAiContextNotFoundError extends Error {
  constructor(id: string) {
    super(`student_ai_context record '${id}' was not found`);
    this.name = "StudentAiContextNotFoundError";
  }
}

export function createStudentAiContextService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_ai_context", {
    createSchema: studentAiContextFieldsSchema,
    updateSchema: updateStudentAiContextSchema,
    createFields: ["student_id", "academic_summary", "verified_skills", "assessment_summary", "project_summary", "experience_summary", "career_preferences", "intelligence_summary", "profile_version", "context_version", "needs_refresh", "generated_at"],
    updateFields: ["student_id", "academic_summary", "verified_skills", "assessment_summary", "project_summary", "experience_summary", "career_preferences", "intelligence_summary", "profile_version", "context_version", "needs_refresh", "generated_at"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentAiContextNotFoundError(id),
  });
}
