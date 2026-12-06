import { platformDb } from "../../../config/database";

export async function listOutboxEvents(limit = 50) {
  // Payload is intentionally omitted (redacted) in control-plane reads.
  return platformDb
    .selectFrom("platform_outbox")
    .select([
      "id",
      "event_type",
      "aggregate_id",
      "status",
      "attempts",
      "available_at",
      "processed_at",
      "created_at",
    ])
    .orderBy("created_at", "desc")
    .limit(limit)
    .execute();
}

export async function replayOutboxEvent(eventId?: string) {
  let query = platformDb
    .updateTable("platform_outbox")
    .set({
      status: "pending",
      available_at: new Date(),
      lease_expires_at: null,
      updated_at: new Date(),
    })
    .where("status", "=", "failed");

  if (eventId) {
    query = query.where("id", "=", eventId);
  }

  return query
    .returning(["id", "event_type", "aggregate_id", "status", "attempts", "available_at"])
    .execute();
}
