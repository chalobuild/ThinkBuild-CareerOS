import { platformDb } from "../../../config/database";

export interface AuditLogFilters {
  collegeId?: string;
  eventType?: string;
  correlationId?: string;
  limit?: number;
}

export async function listAuthAuditLogs(filters?: AuditLogFilters) {
  let query = platformDb
    .selectFrom("auth_audit_logs as l")
    .leftJoin("identities as i", "i.id", "l.identity_id")
    .leftJoin("colleges as c", "c.id", "l.college_id")
    .select([
      "l.id",
      "l.created_at",
      "i.first_name",
      "i.last_name",
      "c.name as college_name",
      "l.event_type",
      "l.event_status",
      "l.ip_address",
      "l.correlation_id",
    ])
    .orderBy("l.created_at", "desc")
    .limit(filters?.limit ?? 100);

  if (filters?.collegeId) query = query.where("l.college_id", "=", filters.collegeId);
  if (filters?.eventType) query = query.where("l.event_type", "=", filters.eventType);
  if (filters?.correlationId) query = query.where("l.correlation_id", "=", filters.correlationId);

  return query.execute();
}

export async function exportAuthAuditLogsCsv(filters?: AuditLogFilters): Promise<string> {
  const rows = await listAuthAuditLogs({ ...filters, limit: filters?.limit ?? 1000 });
  const header = "Time,Identity,College,Event,Result,IP,Correlation\n";
  const body = rows
    .map((r) => {
      const identity = [r.first_name, r.last_name].filter(Boolean).join(" ") || "system";
      const college = r.college_name || "platform";
      return `${r.created_at.toISOString()},${identity},${college},${r.event_type},${r.event_status},${r.ip_address ?? ""},${r.correlation_id}`;
    })
    .join("\n");
  return header + body;
}
