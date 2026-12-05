import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AssessmentSkillsTable } from "../../../database/tenant";

const assessmentSkillsFieldsSchema = z.object({
  assessment_id: z.string(),
  skill_id: z.string(),
  weight: z.union([z.string(), z.number()]).optional(),
}).strict();
const keySchema = z.object({ assessment_id: z.string().min(1), skill_id: z.string().min(1) }).strict();

export type CreateAssessmentSkillsInput = z.input<typeof assessmentSkillsFieldsSchema>;
export type AssessmentSkills = Selectable<AssessmentSkillsTable>;

export class AssessmentSkillsNotFoundError extends Error {
  constructor(key: string) {
    super(`assessment_skills record '${key}' was not found`);
    this.name = "AssessmentSkillsNotFoundError";
  }
}

export function createAssessmentSkillsService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateAssessmentSkillsInput): Promise<AssessmentSkills> {
      const parsed = assessmentSkillsFieldsSchema.parse(input);
      const values: Insertable<AssessmentSkillsTable> = parsed;
      return db.insertInto("assessment_skills").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(assessment_id: string, skill_id: string): Promise<AssessmentSkills> {
      const key = keySchema.parse({ assessment_id, skill_id });
      const row = await db.selectFrom("assessment_skills").selectAll()
        .where("assessment_id", "=", assessment_id)
        .where("skill_id", "=", skill_id)
        .executeTakeFirst();
      if (!row) throw new AssessmentSkillsNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<AssessmentSkills[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("assessment_skills").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(assessment_id: string, skill_id: string): Promise<AssessmentSkills> {
      const key = keySchema.parse({ assessment_id, skill_id });
      let query = db.deleteFrom("assessment_skills");
      query = query.where("assessment_id", "=", key.assessment_id);
      query = query.where("skill_id", "=", key.skill_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new AssessmentSkillsNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
