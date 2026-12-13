import crypto from "node:crypto";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { z } from "zod";
import { getTenantDb } from "../../../database/tenantDb.helper";
import { buildToonAgentPrompt, decodeToon } from "../../../utils/toon.parser";
import { aiGatewayClient } from "../../ai/aiGateway.client";
import {
  getUserQuotaStatus,
  reconcileAiUsage,
  releaseAiReservation,
  reserveAiUnits,
} from "../../ai/aiQuota.service";
import { runResumeSuggestionAgent } from "../../ai/agents";
import { uploadFileToStorage, type UploadedFileResult } from "../../storage/storage.service";

export interface SuggestedEditItem {
  id: string;
  section: string;
  title: string;
  action: "add" | "replace" | "remove";
  originalText?: string;
  proposedText: string;
  reason?: string;
}

export interface ResumeStudioSession {
  id: string;
  collegeId: string;
  userId: string;
  fileName: string;
  resumeUri?: string;
  resumeText: string;
  jobDescription?: string;
  atsScore?: number;
  history: Array<{
    role: "user" | "assistant" | "system";
    text: string;
    suggestedEdits?: SuggestedEditItem[];
  }>;
  appliedUpdates: Array<{ section: string; removedText?: string; addedText: string }>;
  updatedAt: number;
}

const sessionStore = new Map<string, ResumeStudioSession>();

export const analyzeResumeStudioSchema = z
  .object({
    resumeUri: z.string().trim().min(1).optional(),
    resumeText: z.string().trim().min(10).max(24000).optional(),
    jobDescription: z.string().trim().max(12000).optional(),
    query: z.string().trim().max(2000).optional(),
    includeAtsReview: z.boolean().default(true),
  })
  .refine((v) => Boolean(v.resumeUri || v.resumeText || v.query), {
    message: "Provide resumeUri, resumeText, or query",
  });

export const chatResumeStudioSchema = z.object({
  conversationId: z.string().trim().min(1),
  message: z.string().trim().min(1).max(4000),
  targetRole: z.string().trim().max(200).optional(),
});

export const updateResumeStudioSchema = z.object({
  conversationId: z.string().trim().min(1),
  section: z.string().trim().min(1).max(80),
  removedText: z.string().max(4000).optional(),
  addedText: z.string().trim().min(1).max(4000),
});

export const saveResumeDocumentSchema = z.object({
  conversationId: z.string().trim().min(1),
  resumeText: z.string().trim().min(10).max(40000),
});

async function extractInlineTextFromBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<string | undefined> {
  const lower = originalName.toLowerCase();
  if (lower.endsWith(".txt") || mimeType.startsWith("text/")) {
    return buffer.toString("utf8").trim() || undefined;
  }
  if (
    lower.endsWith(".docx") ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    try {
      const res = await mammoth.extractRawText({ buffer });
      return res.value.trim() || undefined;
    } catch {
      if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const res = await parser.getText();
      return res.text.trim() || undefined;
    } catch {
      return undefined;
    } finally {
      await parser.destroy().catch(() => {});
    }
  }
  return undefined;
    }
  }
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const res = await parser.getText();
      return res.text.trim() || undefined;
    } catch {
      return undefined;
    } finally {
      await parser.destroy().catch(() => {});
    }
  }
  return undefined;
}

async function runGoAtsReviewer(input: {
  collegeId: string;
  tenantUserId: string;
  resumeUri: string;
  jobDescription?: string;
}) {
  const db = await getTenantDb(input.collegeId);
  const requestId = crypto.randomUUID();
  const reservation = await reserveAiUnits(db, {
    userId: input.tenantUserId,
    requestId,
    estimatedTokens: 1800,
    estimatedCostUsd: 0.003,
  });

  const startedAt = Date.now();
  try {
    const raw = await aiGatewayClient.startWorkflowRun(
      "resume-reviewer",
      {
        resume_uri: input.resumeUri,
        ...(input.jobDescription ? { job_description: input.jobDescription } : {}),
      },
      {
        requestId,
        collegeId: input.collegeId,
        userId: input.tenantUserId,
        sync: true,
      }
    );

    const usageObj = (raw.usage ?? {}) as {
      model?: string;
      tokens_in?: number;
      tokens_out?: number;
    };

    const usage = await reconcileAiUsage(db, {
      reservationId: reservation.id,
      requestId,
      userId: input.tenantUserId,
      feature: "resume_ats_reviewer",
      provider: "google",
      model: usageObj.model || "gemini-2.5-flash",
      tokensIn: usageObj.tokens_in ?? 0,
      tokensOut: usageObj.tokens_out ?? 0,
      latencyMs: Date.now() - startedAt,
    });

    return { report: raw, usage };
  } catch (err) {
    await releaseAiReservation(db, reservation.id);
    throw err;
  }
}

export async function ingestAndAnalyzeResume(input: {
  collegeId: string;
  tenantUserId: string;
  file?: {
    buffer: Buffer;
    originalname: string;
    mimetype: string;
  };
  resumeUri?: string;
  resumeText?: string;
  jobDescription?: string;
  query?: string;
  includeAtsReview?: boolean;
}) {
  let upload: UploadedFileResult | null = null;
  let effectiveUri = input.resumeUri;
  let effectiveText = input.resumeText;

  if (input.file) {
    upload = await uploadFileToStorage({
      buffer: input.file.buffer,
      originalName: input.file.originalname,
      mimeType: input.file.mimetype,
      collegeId: input.collegeId,
      userId: input.tenantUserId,
      folder: "resumes",
    });
    effectiveUri = upload.uri;

    if (!effectiveText) {
      effectiveText = await extractInlineTextFromBuffer(
        input.file.buffer,
        input.file.originalname,
        input.file.mimetype
      );
    }
  }

  let atsReview: {
    report: Record<string, unknown>;
    usage: { totalTokens: number; costUsd: number };
  } | null = null;
  let atsError: string | null = null;

  if (effectiveUri && effectiveText && input.includeAtsReview !== false) {
    try {
      atsReview = await runGoAtsReviewer({
        collegeId: input.collegeId,
        tenantUserId: input.tenantUserId,
        resumeUri: effectiveUri,
        jobDescription: input.jobDescription,
      });
    } catch (err) {
      atsError = err instanceof Error ? err.message : "ATS reviewer failed";
    }
  }

  const agentResult = await runResumeSuggestionAgent({
    collegeId: input.collegeId,
    tenantUserId: input.tenantUserId,
    data: {
      mode: effectiveText ? "improver" : effectiveUri ? "improver" : "agent",
      ...(effectiveText
        ? { resumeText: effectiveText }
        : effectiveUri
          ? { resumeUri: effectiveUri }
          : {}),
      ...(input.jobDescription ? { jobDescription: input.jobDescription } : {}),
      ...(input.query ? { query: input.query } : {}),
    },
  });

  const embeddedReview =
    !atsReview &&
    agentResult.suggestions &&
    typeof agentResult.suggestions === "object" &&
    "review" in agentResult.suggestions
      ? (agentResult.suggestions.review as Record<string, unknown>)
      : null;

  const atsReport = atsReview?.report ?? embeddedReview ?? null;
  const atsScore =
    typeof atsReport?.final_score === "number" ? atsReport.final_score : undefined;

  const rawSuggestions = (agentResult.suggestions ?? {}) as Record<string, unknown>;
  const rawBullets = Array.isArray(rawSuggestions.rewritten_bullets)
    ? (rawSuggestions.rewritten_bullets as Array<Record<string, unknown>>)
    : [];
  const initialSuggestedEdits: SuggestedEditItem[] = rawBullets
    .filter((b) => typeof b?.improved === "string" && b.improved.trim())
    .slice(0, 5)
    .map((b, idx) => ({
      id: `ingest-edit-${Date.now()}-${idx}`,
      section: String(b.section ?? "EXPERIENCE").trim().toUpperCase(),
      title: `Improve ${String(b.section ?? "Resume").trim()} bullet`,
      action:
        typeof b.original === "string" && b.original.trim() ? "replace" : "add",
      originalText:
        typeof b.original === "string" && b.original.trim()
          ? b.original.trim()
          : undefined,
      proposedText: String(b.improved).trim(),
      reason:
        typeof b.reason === "string" && b.reason.trim()
          ? b.reason.trim()
          : undefined,
    }));

  // Persist session in backend so subsequent chat turns do not re-send resumeText
  const conversationId = crypto.randomUUID();
  const initialSummary =
    typeof rawSuggestions.summary === "string"
      ? String(rawSuggestions.summary)
      : "Resume ingested and analyzed.";

  sessionStore.set(conversationId, {
    id: conversationId,
    collegeId: input.collegeId,
    userId: input.tenantUserId,
    fileName: input.file?.originalname || "Inline Resume",
    resumeUri: effectiveUri,
    resumeText:
      effectiveText ||
      initialSummary ||
      `Resume URI: ${effectiveUri ?? "uploaded"}`,
    jobDescription: input.jobDescription,
    atsScore,
    history: [
      {
        role: "assistant",
        text: initialSummary,
        ...(initialSuggestedEdits.length > 0
          ? { suggestedEdits: initialSuggestedEdits }
          : {}),
      },
    ],
    appliedUpdates: [],
    updatedAt: Date.now(),
  });

  const db = await getTenantDb(input.collegeId);
  const quota = await getUserQuotaStatus(db, input.tenantUserId);

  return {
    conversationId,
    fileName: input.file?.originalname || "Inline Resume",
    resumeText:
      effectiveText ||
      initialSummary ||
      `Resume URI: ${effectiveUri ?? "uploaded"}`,
    upload,
    atsReport,
    atsError,
    suggestions: agentResult.suggestions,
    suggestedEdits: initialSuggestedEdits,
    costing: {
      atsUsage: atsReview?.usage ?? null,
      agentUsage: agentResult.usage,
      totalTokens:
        (atsReview?.usage.totalTokens ?? 0) + agentResult.usage.totalTokens,
      totalCostUsd: Number(
        ((atsReview?.usage.costUsd ?? 0) + agentResult.usage.costUsd).toFixed(6)
      ),
    },
    quota,
  };
}

export async function chatWithIngestedResume(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof chatResumeStudioSchema>;
}) {
  const session = sessionStore.get(input.data.conversationId);
  if (
    !session ||
    session.collegeId !== input.collegeId ||
    session.userId !== input.tenantUserId
  ) {
    throw new Error("Resume session not found. Please ingest or upload a resume first.");
  }

  if (input.data.targetRole) {
    session.jobDescription = input.data.targetRole;
  }

  const db = await getTenantDb(input.collegeId);
  const requestId = crypto.randomUUID();
  const reservation = await reserveAiUnits(db, {
    userId: input.tenantUserId,
    requestId,
    estimatedTokens: 1600,
    estimatedCostUsd: 0.002,
  });

  const startedAt = Date.now();
  try {
    const recentHistory = session.history.slice(-8).map((h) => ({
      role: h.role,
      text: h.text,
    }));
    const prompt = buildToonAgentPrompt({
      instruction: [
        "Answer the user's specific message directly as a conversational resume coach based on the current resume and chat history.",
        "Do NOT repeat a generic full-resume overview unless asked.",
        "Whenever you recommend a resume change or iterate on a previous suggestion based on user feedback, include it in suggested_edits with exact section (SUMMARY, SKILLS, EXPERIENCE, PROJECTS, EDUCATION, ACHIEVEMENTS), short title, action (add, replace, or remove), exact original_text from current_resume (or empty string \"\" if adding new content, never \"-\"), proposed_text, and a 1-line reason.",
        "Never invent metrics: if a metric is needed, ALWAYS use a descriptive field-name placeholder like [field: Processing time in seconds] or [field: Number of tenants] (NEVER bare numbers like [10-20] or [4-5 seconds]) in proposed_text AND explicitly ask the user for those fields in reply.",
        "Quote any TOON table cell containing commas in double quotes.",
      ].join(" "),
      outputSchemaToon: [
        "reply: <direct conversational response to the user's message>",
        "suggested_edits[N]{section,title,action,original_text,proposed_text,reason}:",
        "  <section>,<title>,<action>,<original_text>,<proposed_text>,<reason>",
      ].join("\n"),
      context: {
        target_role: session.jobDescription ?? "",
        ats_score: session.atsScore ?? null,
        current_resume: session.resumeText,
        applied_updates: session.appliedUpdates,
        recent_chat: recentHistory,
        user_message: input.data.message,
      },
    });

    const gen = await aiGatewayClient.generate(
      {
        system_prompt:
          "You are TACIE, an interactive Resume Studio chat agent. Respond in valid TOON format only. Be concise, specific to the user's question, quote cells with commas in double quotes, and never invent metrics.",
        prompt,
        max_tokens: 1100,
        temperature: 0.35,
      },
      {
        requestId,
        collegeId: input.collegeId,
        userId: input.tenantUserId,
      }
    );

    const parsed = decodeToon<{
      reply?: string;
      suggested_edits?: Array<{
        section?: string;
        title?: string;
        action?: string;
        original_text?: string;
        proposed_text?: string;
        reason?: string;
      }>;
    }>(gen.text);

    const replyText =
      (typeof parsed.reply === "string" && parsed.reply.trim()) || gen.text.trim();

    const normalizedEdits: SuggestedEditItem[] = Array.isArray(parsed.suggested_edits)
      ? parsed.suggested_edits
          .filter((e) => e && typeof e.proposed_text === "string" && e.proposed_text.trim())
          .map((e, idx) => {
            const rawAction = String(e.action ?? "add").toLowerCase().trim();
            const action: "add" | "replace" | "remove" =
              rawAction === "replace" || rawAction === "remove" ? rawAction : "add";
            const rawOriginal =
              typeof e.original_text === "string" ? e.original_text.trim() : "";
            const isEmptyOriginal =
              !rawOriginal || /^[-–—]+$/.test(rawOriginal) || /^(none|null|n\/a)$/i.test(rawOriginal);
            const originalText = isEmptyOriginal ? undefined : rawOriginal;
            return {
              id: `edit-${Date.now()}-${idx}`,
              section: String(e.section ?? "EXPERIENCE").trim().toUpperCase(),
              title: String(e.title ?? `Update ${String(e.section ?? "Resume").trim()}`).trim(),
              action: originalText && action === "add" ? "replace" : action,
              originalText,
              proposedText: String(e.proposed_text).trim(),
              reason: typeof e.reason === "string" && e.reason.trim() ? e.reason.trim() : undefined,
            };
          })
      : [];

    session.history.push(
      { role: "user", text: input.data.message },
      {
        role: "assistant",
        text: replyText,
        ...(normalizedEdits.length > 0 ? { suggestedEdits: normalizedEdits } : {}),
      }
    );
    session.updatedAt = Date.now();

    const usage = await reconcileAiUsage(db, {
      reservationId: reservation.id,
      requestId,
      userId: input.tenantUserId,
      feature: "resume_studio_chat_toon",
      provider: "google",
      model: gen.model || "gemini-3.6-flash",
      tokensIn: gen.tokens_in ?? 0,
      tokensOut: gen.tokens_out ?? 0,
      latencyMs: Date.now() - startedAt,
    });

    const quota = await getUserQuotaStatus(db, input.tenantUserId);

    return {
      conversationId: session.id,
      reply: replyText,
      suggestedEdits: normalizedEdits,
      usage,
      quota,
    };
  } catch (err) {
    await releaseAiReservation(db, reservation.id);
    throw err;
  }
}

export function applyResumeStudioUpdate(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof updateResumeStudioSchema>;
}) {
  const session = sessionStore.get(input.data.conversationId);
  if (
    !session ||
    session.collegeId !== input.collegeId ||
    session.userId !== input.tenantUserId
  ) {
    throw new Error("Resume session not found.");
  }

  if (input.data.removedText && session.resumeText.includes(input.data.removedText)) {
    session.resumeText = session.resumeText.replace(
      input.data.removedText,
      input.data.addedText
    );
  } else {
    session.resumeText = `${session.resumeText}\n[${input.data.section}] ${input.data.addedText}`.trim();
  }

  session.appliedUpdates.push({
    section: input.data.section,
    removedText: input.data.removedText,
    addedText: input.data.addedText,
  });
  session.history.push({
    role: "system",
    text: `Applied resume update in ${input.data.section}: ${input.data.addedText}`,
  });
  session.updatedAt = Date.now();

  return {
    conversationId: session.id,
    appliedCount: session.appliedUpdates.length,
    resumeText: session.resumeText,
    updatedAt: session.updatedAt,
  };
}

export function saveResumeStudioDocument(input: {
  collegeId: string;
  tenantUserId: string;
  data: z.infer<typeof saveResumeDocumentSchema>;
}) {
  const session = sessionStore.get(input.data.conversationId);
  if (
    !session ||
    session.collegeId !== input.collegeId ||
    session.userId !== input.tenantUserId
  ) {
    throw new Error("Resume session not found.");
  }

  session.resumeText = input.data.resumeText;
  session.updatedAt = Date.now();

  return {
    conversationId: session.id,
    resumeText: session.resumeText,
    updatedAt: session.updatedAt,
  };
}

export function listResumeStudioSessions(input: {
  collegeId: string;
  tenantUserId: string;
}) {
  const list = Array.from(sessionStore.values())
    .filter(
      (s) => s.collegeId === input.collegeId && s.userId === input.tenantUserId
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((s) => ({
      id: s.id,
      fileName: s.fileName,
      resumeUri: s.resumeUri,
      resumeText: s.resumeText,
      atsScore: s.atsScore,
      messageCount: s.history.length,
      appliedCount: s.appliedUpdates.length,
      appliedUpdates: s.appliedUpdates,
      history: s.history,
      updatedAt: s.updatedAt,
    }));
  return list;
}

export function startNewResumeChat(input: {
  collegeId: string;
  tenantUserId: string;
  sourceConversationId?: string;
}) {
  const source = input.sourceConversationId
    ? sessionStore.get(input.sourceConversationId)
    : undefined;

  if (
    source &&
    (source.collegeId !== input.collegeId || source.userId !== input.tenantUserId)
  ) {
    throw new Error("Source resume session not found");
  }

  const newId = crypto.randomUUID();
  const created: ResumeStudioSession = {
    id: newId,
    collegeId: input.collegeId,
    userId: input.tenantUserId,
    fileName: source?.fileName ?? "Current Resume",
    resumeUri: source?.resumeUri,
    resumeText: source?.resumeText ?? "",
    jobDescription: source?.jobDescription,
    atsScore: source?.atsScore,
    history: [],
    appliedUpdates: source ? [...source.appliedUpdates] : [],
    updatedAt: Date.now(),
  };

  sessionStore.set(newId, created);

  return {
    conversationId: created.id,
    fileName: created.fileName,
    resumeText: created.resumeText,
    atsScore: created.atsScore,
    appliedUpdates: created.appliedUpdates,
    updatedAt: created.updatedAt,
  };
}
