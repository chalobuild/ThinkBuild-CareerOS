import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, ResumeItemEvidenceTable } from "../../../database/tenant";

const resumeItemEvidenceFieldsSchema = z.object({
  resume_item_id: z.string(),
  evidence_id: z.string(),
  student_id: z.string(),
}).strict();
const keySchema = z.object({ resume_item_id: z.string().min(1), evidence_id: z.string().min(1) }).strict();

export type CreateResumeItemEvidenceInput = z.input<typeof resumeItemEvidenceFieldsSchema>;
export type ResumeItemEvidence = Selectable<ResumeItemEvidenceTable>;

export class ResumeItemEvidenceNotFoundError extends Error {
  constructor(key: string) {
    super(`resume_item_evidence record '${key}' was not found`);
    this.name = "ResumeItemEvidenceNotFoundError";
  }
}

export function createResumeItemEvidenceService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateResumeItemEvidenceInput): Promise<ResumeItemEvidence> {
      const parsed = resumeItemEvidenceFieldsSchema.parse(input);
      const values: Insertable<ResumeItemEvidenceTable> = parsed;
      return db.insertInto("resume_item_evidence").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(resume_item_id: string, evidence_id: string): Promise<ResumeItemEvidence> {
      const key = keySchema.parse({ resume_item_id, evidence_id });
      const row = await db.selectFrom("resume_item_evidence").selectAll()
        .where("resume_item_id", "=", resume_item_id)
        .where("evidence_id", "=", evidence_id)
        .executeTakeFirst();
      if (!row) throw new ResumeItemEvidenceNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<ResumeItemEvidence[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("resume_item_evidence").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(resume_item_id: string, evidence_id: string): Promise<ResumeItemEvidence> {
      const key = keySchema.parse({ resume_item_id, evidence_id });
      let query = db.deleteFrom("resume_item_evidence");
      query = query.where("resume_item_id", "=", key.resume_item_id);
      query = query.where("evidence_id", "=", key.evidence_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new ResumeItemEvidenceNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
