import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, StudentSkillEvidenceTable } from "../../../database/tenant";

const studentSkillEvidenceFieldsSchema = z.object({
  student_skill_id: z.string(),
  evidence_id: z.string(),
  student_id: z.string(),
}).strict();
const keySchema = z.object({ student_skill_id: z.string().min(1), evidence_id: z.string().min(1) }).strict();

export type CreateStudentSkillEvidenceInput = z.input<typeof studentSkillEvidenceFieldsSchema>;
export type StudentSkillEvidence = Selectable<StudentSkillEvidenceTable>;

export class StudentSkillEvidenceNotFoundError extends Error {
  constructor(key: string) {
    super(`student_skill_evidence record '${key}' was not found`);
    this.name = "StudentSkillEvidenceNotFoundError";
  }
}

export function createStudentSkillEvidenceService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateStudentSkillEvidenceInput): Promise<StudentSkillEvidence> {
      const parsed = studentSkillEvidenceFieldsSchema.parse(input);
      const values: Insertable<StudentSkillEvidenceTable> = parsed;
      return db.insertInto("student_skill_evidence").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(student_skill_id: string, evidence_id: string): Promise<StudentSkillEvidence> {
      const key = keySchema.parse({ student_skill_id, evidence_id });
      const row = await db.selectFrom("student_skill_evidence").selectAll()
        .where("student_skill_id", "=", student_skill_id)
        .where("evidence_id", "=", evidence_id)
        .executeTakeFirst();
      if (!row) throw new StudentSkillEvidenceNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<StudentSkillEvidence[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("student_skill_evidence").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(student_skill_id: string, evidence_id: string): Promise<StudentSkillEvidence> {
      const key = keySchema.parse({ student_skill_id, evidence_id });
      let query = db.deleteFrom("student_skill_evidence");
      query = query.where("student_skill_id", "=", key.student_skill_id);
      query = query.where("evidence_id", "=", key.evidence_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new StudentSkillEvidenceNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
