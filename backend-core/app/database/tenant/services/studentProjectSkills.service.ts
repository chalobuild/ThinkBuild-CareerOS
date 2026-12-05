import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentProjectSkillsTable } from "../../../database/tenant";

const studentProjectSkillsFieldsSchema = z.object({
  project_id: z.string(),
  skill_id: z.string(),
}).strict();
const keySchema = z.object({ project_id: z.string().min(1), skill_id: z.string().min(1) }).strict();

export type CreateStudentProjectSkillsInput = z.input<typeof studentProjectSkillsFieldsSchema>;
export type StudentProjectSkills = Selectable<StudentProjectSkillsTable>;

export class StudentProjectSkillsNotFoundError extends Error {
  constructor(key: string) {
    super(`student_project_skills record '${key}' was not found`);
    this.name = "StudentProjectSkillsNotFoundError";
  }
}

export function createStudentProjectSkillsService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateStudentProjectSkillsInput): Promise<StudentProjectSkills> {
      const parsed = studentProjectSkillsFieldsSchema.parse(input);
      const values: Insertable<StudentProjectSkillsTable> = parsed;
      return db.insertInto("student_project_skills").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(project_id: string, skill_id: string): Promise<StudentProjectSkills> {
      const key = keySchema.parse({ project_id, skill_id });
      const row = await db.selectFrom("student_project_skills").selectAll()
        .where("project_id", "=", project_id)
        .where("skill_id", "=", skill_id)
        .executeTakeFirst();
      if (!row) throw new StudentProjectSkillsNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<StudentProjectSkills[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("student_project_skills").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(project_id: string, skill_id: string): Promise<StudentProjectSkills> {
      const key = keySchema.parse({ project_id, skill_id });
      let query = db.deleteFrom("student_project_skills");
      query = query.where("project_id", "=", key.project_id);
      query = query.where("skill_id", "=", key.skill_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new StudentProjectSkillsNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
