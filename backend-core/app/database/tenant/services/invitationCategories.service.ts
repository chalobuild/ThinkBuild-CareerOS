import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, InvitationCategoriesTable } from "../../../database/tenant";

const invitationCategoriesFieldsSchema = z.object({
  invitation_id: z.string(),
  category_id: z.string(),
}).strict();
const keySchema = z.object({ invitation_id: z.string().min(1), category_id: z.string().min(1) }).strict();

export type CreateInvitationCategoriesInput = z.input<typeof invitationCategoriesFieldsSchema>;
export type InvitationCategories = Selectable<InvitationCategoriesTable>;

export class InvitationCategoriesNotFoundError extends Error {
  constructor(key: string) {
    super(`invitation_categories record '${key}' was not found`);
    this.name = "InvitationCategoriesNotFoundError";
  }
}

export function createInvitationCategoriesService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateInvitationCategoriesInput): Promise<InvitationCategories> {
      const parsed = invitationCategoriesFieldsSchema.parse(input);
      const values: Insertable<InvitationCategoriesTable> = parsed;
      return db.insertInto("invitation_categories").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(invitation_id: string, category_id: string): Promise<InvitationCategories> {
      const key = keySchema.parse({ invitation_id, category_id });
      const row = await db.selectFrom("invitation_categories").selectAll()
        .where("invitation_id", "=", invitation_id)
        .where("category_id", "=", category_id)
        .executeTakeFirst();
      if (!row) throw new InvitationCategoriesNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<InvitationCategories[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("invitation_categories").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(invitation_id: string, category_id: string): Promise<InvitationCategories> {
      const key = keySchema.parse({ invitation_id, category_id });
      let query = db.deleteFrom("invitation_categories");
      query = query.where("invitation_id", "=", key.invitation_id);
      query = query.where("category_id", "=", key.category_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new InvitationCategoriesNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
