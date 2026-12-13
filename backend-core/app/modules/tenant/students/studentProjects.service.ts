import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentProjectsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentProjectsFieldsSchema = z.object({
  student_id: z.string(),
  title: z.string(),
  description: z.string(),
  contribution: z.string().nullable(),
  repository_url: z.string().nullable(),
  demo_url: z.string().nullable(),
  started_on: z.iso.date().nullable().optional(),
  ended_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict();
const updateStudentProjectsSchema = z.object({
  student_id: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  contribution: z.string().nullable().optional(),
  repository_url: z.string().nullable().optional(),
  demo_url: z.string().nullable().optional(),
  started_on: z.iso.date().nullable().optional(),
  ended_on: z.iso.date().nullable().optional(),
  verification_status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one student projects field must be provided",
});

export type CreateStudentProjectsInput = z.input<typeof studentProjectsFieldsSchema>;
export type UpdateStudentProjectsInput = z.input<typeof updateStudentProjectsSchema>;
export type StudentProjects = Selectable<StudentProjectsTable>;
export type ListStudentProjectsOptions = { limit?: number; offset?: number };

export class StudentProjectsNotFoundError extends Error {
  constructor(id: string) {
    super(`student_projects record '${id}' was not found`);
    this.name = "StudentProjectsNotFoundError";
  }
}

export function createStudentProjectsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_projects", {
    createSchema: studentProjectsFieldsSchema,
    updateSchema: updateStudentProjectsSchema,
    createFields: ["student_id", "title", "description", "contribution", "repository_url", "demo_url", "started_on", "ended_on", "verification_status"],
    updateFields: ["student_id", "title", "description", "contribution", "repository_url", "demo_url", "started_on", "ended_on", "verification_status"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new StudentProjectsNotFoundError(id),
  });
}
