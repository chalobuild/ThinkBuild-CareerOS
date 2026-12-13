import type { Kysely } from "kysely";
import { TenantDatabase } from "../database";

export async function getFlagWith3MessageWindow(
  db: Kysely<TenantDatabase>,
  flagId: string
) {
  const flag = await db
    .selectFrom("connection_flags")
    .selectAll()
    .where("id", "=", flagId)
    .executeTakeFirstOrThrow();

  const flaggedMsg = await db
    .selectFrom("connection_messages")
    .selectAll()
    .where("id", "=", flag.flagged_message_id)
    .executeTakeFirstOrThrow();

  const [before, after] = await Promise.all([
    db
      .selectFrom("connection_messages")
      .selectAll()
      .where("thread_id", "=", flag.thread_id)
      .where("created_at", "<", flaggedMsg.created_at)
      .orderBy("created_at", "desc")
      .limit(1)
      .executeTakeFirst(),
    db
      .selectFrom("connection_messages")
      .selectAll()
      .where("thread_id", "=", flag.thread_id)
      .where("created_at", ">", flaggedMsg.created_at)
      .orderBy("created_at", "asc")
      .limit(1)
      .executeTakeFirst(),
  ]);

  return {
    flag,
    transcript: [before, flaggedMsg, after].filter(Boolean),
  };
}

export async function resolveConnectionFlag(
  db: Kysely<TenantDatabase>,
  input: {
    flagId: string;
    action: "suspended_alumnus" | "sent_warning" | "dismissed";
    note?: string;
    reviewerIdentityId: string;
  }
) {
  return db.transaction().execute(async (trx) => {
    const updatedFlag = await trx
      .updateTable("connection_flags")
      .set({
        status: "resolved",
        resolution_action: input.action,
        resolution_note: input.note ?? null,
        resolved_by_identity_id: input.reviewerIdentityId,
        resolved_at: new Date(),
        updated_at: new Date(),
      })
      .where("id", "=", input.flagId)
      .returningAll()
      .executeTakeFirstOrThrow();

    if (input.action === "suspended_alumnus") {
      const thread = await trx
        .selectFrom("connection_threads")
        .select(["id", "alumni_user_id"])
        .where("id", "=", updatedFlag.thread_id)
        .executeTakeFirstOrThrow();

      await trx
        .updateTable("alumni_profiles")
        .set({ chat_access_status: "suspended", updated_at: new Date() })
        .where("user_id", "=", thread.alumni_user_id)
        .execute();

      await trx
        .updateTable("connection_threads")
        .set({ status: "suspended", updated_at: new Date() })
        .where("id", "=", thread.id)
        .execute();
    }

    return updatedFlag;
  });
}