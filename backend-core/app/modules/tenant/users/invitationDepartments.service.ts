import { type Insertable, type Kysely, type Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, InvitationDepartmentsTable } from "../../../database/tenant";

const invitationDepartmentsFieldsSchema = z.object({
  invitation_id: z.string(),
  department_id: z.string(),
  membership_type: z.string(),
  is_primary: z.boolean().optional(),
}).strict();
const keySchema = z.object({ invitation_id: z.string().min(1), department_id: z.string().min(1) }).strict();

export type CreateInvitationDepartmentsInput = z.input<typeof invitationDepartmentsFieldsSchema>;
export type InvitationDepartments = Selectable<InvitationDepartmentsTable>;

export class InvitationDepartmentsNotFoundError extends Error {
  constructor(key: string) {
    super(`invitation_departments record '${key}' was not found`);
    this.name = "InvitationDepartmentsNotFoundError";
  }
}

export function createInvitationDepartmentsService(db: Kysely<TenantDatabase>) {
  return {
    async create(input: CreateInvitationDepartmentsInput): Promise<InvitationDepartments> {
      const parsed = invitationDepartmentsFieldsSchema.parse(input);
      const values: Insertable<InvitationDepartmentsTable> = parsed;
      return db.insertInto("invitation_departments").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getByKey(invitation_id: string, department_id: string): Promise<InvitationDepartments> {
      const key = keySchema.parse({ invitation_id, department_id });
      const row = await db.selectFrom("invitation_departments").selectAll()
        .where("invitation_id", "=", invitation_id)
        .where("department_id", "=", department_id)
        .executeTakeFirst();
      if (!row) throw new InvitationDepartmentsNotFoundError(Object.values(key).join(", "));
      return row;
    },

    async list(options: { limit?: number; offset?: number } = {}): Promise<InvitationDepartments[]> {
      const limit = options.limit ?? 50;
      const offset = options.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("limit must be an integer between 1 and 100");
      if (!Number.isInteger(offset) || offset < 0) throw new Error("offset must be a non-negative integer");
      return db.selectFrom("invitation_departments").selectAll().limit(limit).offset(offset).execute();
    },

    async delete(invitation_id: string, department_id: string): Promise<InvitationDepartments> {
      const key = keySchema.parse({ invitation_id, department_id });
      let query = db.deleteFrom("invitation_departments");
      query = query.where("invitation_id", "=", key.invitation_id);
      query = query.where("department_id", "=", key.department_id);
      const deleted = await query.returningAll().executeTakeFirst();
      if (!deleted) throw new InvitationDepartmentsNotFoundError(Object.values(key).join(", "));
      return deleted;
    },
  };
}
