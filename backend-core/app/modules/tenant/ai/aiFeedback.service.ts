import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, AiFeedbackTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const aiFeedbackFieldsSchema = z.object({
  user_id: z.string(),
  message_id: z.string(),
  rating: z.number().int(),
  comment: z.string().nullable(),
}).strict();
const updateAiFeedbackSchema = z.object({}).strict().refine(
  () => false,
  { message: "AiFeedback records cannot be updated" },
);

export type CreateAiFeedbackInput = z.input<typeof aiFeedbackFieldsSchema>;
export type UpdateAiFeedbackInput = z.input<typeof updateAiFeedbackSchema>;
export type AiFeedback = Selectable<AiFeedbackTable>;
export type ListAiFeedbackOptions = { limit?: number; offset?: number };

export class AiFeedbackNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_feedback record '${id}' was not found`);
    this.name = "AiFeedbackNotFoundError";
  }
}

export function createAiFeedbackService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "ai_feedback", {
    createSchema: aiFeedbackFieldsSchema,
    updateSchema: updateAiFeedbackSchema,
    createFields: ["user_id", "message_id", "rating", "comment"],
    updateFields: [],
    deletePolicy: { kind: "disabled" },
    immutable: true,
    hasUpdatedAt: false,
    notFoundError: (id) => new AiFeedbackNotFoundError(id),
  });
}
