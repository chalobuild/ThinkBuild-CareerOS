import { z } from "zod";
import { getTenantDb } from "../../../database/tenantDb.helper";
import {
  getFlagWith3MessageWindow,
  resolveConnectionFlag,
} from "../../../utils/getFlaggedMessage.helper";

const MONTHLY_STUDENT_REQUEST_LIMIT = 5;

const PAYMENT_FLAG_REGEX =
  /\b(send\s+me\s+a?\s*fee|pay\s+me|upi|gpay|phonepe|paytm|bank\s+transfer|charge\s+for\s+referral)\b/i;

export const createRequestSchema = z.object({
  alumniUserId: z.string().uuid(),
  helpTopic: z.string().trim().min(2).max(80),
  note: z.string().trim().min(5).max(300),
  shareNameDegree: z.boolean().default(true),
  shareReadinessSkills: z.boolean().default(true),
  shareResume: z.boolean().default(false),
  resumeVersionId: z.string().uuid().nullable().optional(),
});

export const updateAlumniAvailabilitySchema = z
  .object({
    openToRequests: z.boolean().optional(),
    monthlyRequestLimit: z.number().int().min(1).max(20).optional(),
    mentorshipTopics: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "At least one availability field must be provided",
  });

export const respondRequestSchema = z.object({
  action: z.enum(["accepted", "declined", "reported"]),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export const offerSessionSchema = z.object({
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(10).max(120).default(20),
  meetingMode: z.enum(["video_call", "audio_call", "in_person"]).default("video_call"),
  meetingUrl: z.string().url().nullable().optional(),
});

export const respondSessionSchema = z.object({
  status: z.enum(["accepted", "reschedule_requested"]),
});

export const resolveFlagSchema = z.object({
  action: z.enum(["suspended_alumnus", "sent_warning", "dismissed"]),
  note: z.string().trim().max(1000).optional(),
});

export async function listMentorsForStudent(input: {
  collegeId: string;
  tenantUserId: string;
  search?: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [alumniRows, myRequests] = await Promise.all([
    db
      .selectFrom("alumni_profiles as ap")
      .innerJoin("users as u", "u.id", "ap.user_id")
      .select([
        "ap.id",
        "ap.user_id",
        "u.display_name",
        "ap.degree",
        "ap.graduation_year",
        "ap.current_company",
        "ap.current_role",
        "ap.open_to_requests",
        "ap.typical_reply_days",
        "ap.mentorship_topics",
      ])
      .where("ap.status", "=", "active")
      .where("ap.deleted_at", "is", null)
      .where("ap.chat_access_status", "=", "active")
      .where("u.status", "=", "active")
      .where("u.deleted_at", "is", null)
      .orderBy("ap.open_to_requests", "desc")
      .orderBy("ap.graduation_year", "desc")
      .execute(),
    db
      .selectFrom("connection_requests")
      .select(["alumni_user_id", "created_at", "status"])
      .where("student_user_id", "=", input.tenantUserId)
      .execute(),
  ]);

  const usedThisMonth = myRequests.filter(
    (r) => new Date(r.created_at) >= startOfMonth
  ).length;

  const searchLower = input.search?.trim().toLowerCase() ?? "";
  const filtered = searchLower
    ? alumniRows.filter((row) => {
        const topics = Array.isArray(row.mentorship_topics)
          ? row.mentorship_topics.join(" ").toLowerCase()
          : "";
        return (
          row.display_name.toLowerCase().includes(searchLower) ||
          (row.current_company ?? "").toLowerCase().includes(searchLower) ||
          (row.current_role ?? "").toLowerCase().includes(searchLower) ||
          topics.includes(searchLower)
        );
      })
    : alumniRows;

  return {
    requestsLeftThisMonth: Math.max(0, MONTHLY_STUDENT_REQUEST_LIMIT - usedThisMonth),
    sentMentorIds: myRequests
      .filter((r) => r.status === "pending" || r.status === "accepted")
      .map((r) => r.alumni_user_id),
    mentors: filtered,
  };
}

export async function createConnectionRequest(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof createRequestSchema>;
}) {
  const db = await getTenantDb(input.collegeId);
  if (input.data.alumniUserId === input.tenantUserId) {
    throw new Error("Cannot send a connection request to yourself");
  }

  const alumnus = await db
    .selectFrom("alumni_profiles")
    .select(["user_id", "open_to_requests", "chat_access_status", "status"])
    .where("user_id", "=", input.data.alumniUserId)
    .where("deleted_at", "is", null)
    .executeTakeFirst();

  if (!alumnus || alumnus.status !== "active" || alumnus.chat_access_status !== "active") {
    throw new Error("Alumnus is not available for requests");
  }
  if (!alumnus.open_to_requests) {
    throw new Error("Alumnus is currently not accepting new requests");
  }

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const countRow = await db
    .selectFrom("connection_requests")
    .select((eb) => eb.fn.count<string>("id").as("total"))
    .where("student_user_id", "=", input.tenantUserId)
    .where("created_at", ">=", startOfMonth)
    .executeTakeFirst();

  if (Number(countRow?.total ?? 0) >= MONTHLY_STUDENT_REQUEST_LIMIT) {
    throw new Error("Monthly connection request limit reached");
  }

  const created = await db
    .insertInto("connection_requests")
    .values({
      student_user_id: input.tenantUserId,
      alumni_user_id: input.data.alumniUserId,
      help_topic: input.data.helpTopic,
      note: input.data.note,
      share_name_degree: input.data.shareNameDegree,
      share_readiness_skills: input.data.shareReadinessSkills,
      share_resume: input.data.shareResume,
      resume_version_id: input.data.resumeVersionId ?? null,
      status: "pending",
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return created;
}

export async function listStudentThreads(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  return db
    .selectFrom("connection_threads as ct")
    .innerJoin("users as au", "au.id", "ct.alumni_user_id")
    .leftJoin("alumni_profiles as ap", "ap.user_id", "au.id")
    .innerJoin("connection_requests as cr", "cr.id", "ct.request_id")
    .select([
      "ct.id",
      "ct.status",
      "ct.last_message_at",
      "cr.help_topic",
      "au.id as alumni_user_id",
      "au.display_name as alumni_name",
      "ap.current_role",
      "ap.current_company",
    ])
    .where("ct.student_user_id", "=", input.tenantUserId)
    .orderBy("ct.last_message_at", "desc")
    .execute();
}

export async function getThreadMessages(input: {
  collegeId: string;
  tenantUserId: string;
  threadId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const thread = await db
    .selectFrom("connection_threads")
    .selectAll()
    .where("id", "=", input.threadId)
    .executeTakeFirst();

  if (
    !thread ||
    (thread.student_user_id !== input.tenantUserId &&
      thread.alumni_user_id !== input.tenantUserId)
  ) {
    throw new Error("Connection thread not found");
  }

  const [messages, sessions] = await Promise.all([
    db
      .selectFrom("connection_messages")
      .selectAll()
      .where("thread_id", "=", thread.id)
      .orderBy("created_at", "asc")
      .execute(),
    db
      .selectFrom("mentorship_sessions")
      .selectAll()
      .where("thread_id", "=", thread.id)
      .orderBy("created_at", "desc")
      .execute(),
  ]);

  return { thread, messages, sessions };
}

export async function sendThreadMessage(input: {
  collegeId: string;
  tenantUserId: string;
  threadId: string;
  body: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const thread = await db
    .selectFrom("connection_threads")
    .selectAll()
    .where("id", "=", input.threadId)
    .executeTakeFirst();

  if (
    !thread ||
    (thread.student_user_id !== input.tenantUserId &&
      thread.alumni_user_id !== input.tenantUserId)
  ) {
    throw new Error("Connection thread not found");
  }

  if (thread.status !== "active") {
    throw new Error(`Cannot send message: thread is ${thread.status}`);
  }

  const isAutoFlagged = PAYMENT_FLAG_REGEX.test(input.body);

  return db.transaction().execute(async (trx) => {
    const msg = await trx
      .insertInto("connection_messages")
      .values({
        thread_id: thread.id,
        sender_user_id: input.tenantUserId,
        body: input.body,
        is_auto_flagged: isAutoFlagged,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    await trx
      .updateTable("connection_threads")
      .set({ last_message_at: new Date(), updated_at: new Date() })
      .where("id", "=", thread.id)
      .execute();

    if (isAutoFlagged) {
      await trx
        .insertInto("connection_flags")
        .values({
          thread_id: thread.id,
          flagged_message_id: msg.id,
          source: "auto_flag",
          reason: "Asked for payment",
          severity: "high",
          status: "open",
        })
        .execute();
    }

    return msg;
  });
}

export async function offerMentorshipSession(input: {
  collegeId: string;
  tenantUserId: string;
  threadId: string;
  data: z.infer<typeof offerSessionSchema>;
}) {
  const db = await getTenantDb(input.collegeId);
  const thread = await db
    .selectFrom("connection_threads")
    .selectAll()
    .where("id", "=", input.threadId)
    .executeTakeFirst();

  if (!thread || thread.alumni_user_id !== input.tenantUserId) {
    throw new Error("Only the alumnus in this thread can offer a session");
  }

  return db
    .insertInto("mentorship_sessions")
    .values({
      thread_id: thread.id,
      offered_by_user_id: input.tenantUserId,
      scheduled_at: new Date(input.data.scheduledAt),
      duration_minutes: input.data.durationMinutes,
      meeting_mode: input.data.meetingMode,
      meeting_url: input.data.meetingUrl ?? null,
      status: "offered",
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function respondToMentorshipSession(input: {
  collegeId: string;
  tenantUserId: string;
  sessionId: string;
  status: "accepted" | "reschedule_requested";
}) {
  const db = await getTenantDb(input.collegeId);
  const session = await db
    .selectFrom("mentorship_sessions as ms")
    .innerJoin("connection_threads as ct", "ct.id", "ms.thread_id")
    .select(["ms.id", "ct.student_user_id", "ct.alumni_user_id"])
    .where("ms.id", "=", input.sessionId)
    .executeTakeFirst();

  if (
    !session ||
    (session.student_user_id !== input.tenantUserId &&
      session.alumni_user_id !== input.tenantUserId)
  ) {
    throw new Error("Mentorship session not found");
  }

  return db
    .updateTable("mentorship_sessions")
    .set({ status: input.status, updated_at: new Date() })
    .where("id", "=", input.sessionId)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function getAlumniConnectDashboard(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const profile = await db
    .selectFrom("alumni_profiles")
    .selectAll()
    .where("user_id", "=", input.tenantUserId)
    .where("deleted_at", "is", null)
    .executeTakeFirstOrThrow();

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [incomingRequests, acceptedThisMonth, activeThreads] = await Promise.all([
    db
      .selectFrom("connection_requests as cr")
      .innerJoin("users as su", "su.id", "cr.student_user_id")
      .leftJoin("student_profiles as sp", "sp.user_id", "su.id")
      .select([
        "cr.id",
        "cr.student_user_id",
        "su.display_name as student_name",
        "sp.degree",
        "sp.graduation_year",
        "cr.help_topic",
        "cr.note",
        "cr.status",
        "cr.created_at",
      ])
      .where("cr.alumni_user_id", "=", input.tenantUserId)
      .where("cr.status", "=", "pending")
      .orderBy("cr.created_at", "desc")
      .execute(),
    db
      .selectFrom("connection_requests")
      .select((eb) => eb.fn.count<string>("id").as("total"))
      .where("alumni_user_id", "=", input.tenantUserId)
      .where("status", "=", "accepted")
      .where("responded_at", ">=", startOfMonth)
      .executeTakeFirst(),
    db
      .selectFrom("connection_threads as ct")
      .innerJoin("users as su", "su.id", "ct.student_user_id")
      .select(["ct.id", "su.display_name as student_name", "ct.last_message_at", "ct.status"])
      .where("ct.alumni_user_id", "=", input.tenantUserId)
      .where("ct.status", "=", "active")
      .orderBy("ct.last_message_at", "desc")
      .execute(),
  ]);

  return {
    profile,
    monthlyUsed: Number(acceptedThisMonth?.total ?? 0),
    incomingRequests,
    activeThreads,
  };
}

export async function updateAlumniAvailability(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof updateAlumniAvailabilitySchema>;
}) {
  const db = await getTenantDb(input.collegeId);
  return db
    .updateTable("alumni_profiles")
    .set({
      ...(input.data.openToRequests !== undefined
        ? { open_to_requests: input.data.openToRequests }
        : {}),
      ...(input.data.monthlyRequestLimit !== undefined
        ? { monthly_request_limit: input.data.monthlyRequestLimit }
        : {}),
      ...(input.data.mentorshipTopics !== undefined
        ? { mentorship_topics: JSON.stringify(input.data.mentorshipTopics) }
        : {}),
      updated_at: new Date(),
    })
    .where("user_id", "=", input.tenantUserId)
    .where("deleted_at", "is", null)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function respondToConnectionRequest(input: {
  collegeId: string;
  tenantUserId: string;
  requestId: string;
  action: "accepted" | "declined" | "reported";
}) {
  const db = await getTenantDb(input.collegeId);
  return db.transaction().execute(async (trx) => {
    const reqRow = await trx
      .selectFrom("connection_requests")
      .selectAll()
      .where("id", "=", input.requestId)
      .where("alumni_user_id", "=", input.tenantUserId)
      .executeTakeFirst();

    if (!reqRow || reqRow.status !== "pending") {
      throw new Error("Pending connection request not found");
    }

    const updatedRequest = await trx
      .updateTable("connection_requests")
      .set({
        status: input.action,
        responded_at: new Date(),
        updated_at: new Date(),
      })
      .where("id", "=", reqRow.id)
      .returningAll()
      .executeTakeFirstOrThrow();

    let thread = null;
    if (input.action === "accepted") {
      thread = await trx
        .insertInto("connection_threads")
        .values({
          request_id: reqRow.id,
          student_user_id: reqRow.student_user_id,
          alumni_user_id: reqRow.alumni_user_id,
          status: "active",
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    return { request: updatedRequest, thread };
  });
}

export async function listFlaggedConnections(input: {
  collegeId: string;
  status?: "open" | "resolved";
}) {
  const db = await getTenantDb(input.collegeId);
  const allFlags = await db
    .selectFrom("connection_flags as cf")
    .innerJoin("connection_threads as ct", "ct.id", "cf.thread_id")
    .innerJoin("users as su", "su.id", "ct.student_user_id")
    .innerJoin("users as au", "au.id", "ct.alumni_user_id")
    .select([
      "cf.id",
      "cf.thread_id",
      "cf.source",
      "cf.reason",
      "cf.severity",
      "cf.status",
      "cf.resolution_action",
      "cf.resolution_note",
      "cf.created_at",
      "cf.resolved_at",
      "su.display_name as student_name",
      "au.display_name as alumni_name",
    ])
    .orderBy("cf.created_at", "desc")
    .execute();

  const openFlags = allFlags.filter((f) => f.status === "open");
  return {
    openCount: openFlags.length,
    highSeverityCount: openFlags.filter((f) => f.severity === "high").length,
    flags: input.status ? allFlags.filter((f) => f.status === input.status) : allFlags,
  };
}

export async function getFlaggedConnectionDetail(input: {
  collegeId: string;
  flagId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  return getFlagWith3MessageWindow(db, input.flagId);
}

export async function resolveFlaggedConnection(input: {
  collegeId: string;
  flagId: string;
  action: "suspended_alumnus" | "sent_warning" | "dismissed";
  note?: string;
  reviewerIdentityId: string;
}) {
  const db = await getTenantDb(input.collegeId);
  return resolveConnectionFlag(db, {
    flagId: input.flagId,
    action: input.action,
    note: input.note,
    reviewerIdentityId: input.reviewerIdentityId,
  });
}
