import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentReadinessScoresTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const studentReadinessScoresFieldsSchema = z.object({
  student_id: z.string(),
  score: z.union([z.string(), z.number()]),
  scoring_version: z.string(),
  components: z.json().optional(),
  evaluated_at: z.coerce.date().optional(),
}).strict();
const updateStudentReadinessScoresSchema = z.object({}).strict().refine(
  () => false,
  { message: "StudentReadinessScores records cannot be updated" },
);

export type CreateStudentReadinessScoresInput = z.input<typeof studentReadinessScoresFieldsSchema>;
export type UpdateStudentReadinessScoresInput = z.input<typeof updateStudentReadinessScoresSchema>;
export type StudentReadinessScores = Selectable<StudentReadinessScoresTable>;
export type ListStudentReadinessScoresOptions = { limit?: number; offset?: number };

export class StudentReadinessScoresNotFoundError extends Error {
  constructor(id: string) {
    super(`student_readiness_scores record '${id}' was not found`);
    this.name = "StudentReadinessScoresNotFoundError";
  }
}

export function createStudentReadinessScoresService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "student_readiness_scores", {
    createSchema: studentReadinessScoresFieldsSchema,
    updateSchema: updateStudentReadinessScoresSchema,
    createFields: ["student_id", "score", "scoring_version", "components", "evaluated_at"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new StudentReadinessScoresNotFoundError(id),
  });
}
