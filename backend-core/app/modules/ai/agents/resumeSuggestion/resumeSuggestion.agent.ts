import crypto from "node:crypto";
import { z } from "zod";
import { getTenantDb } from "../../../../database/tenantDb.helper";
import { buildToonAgentPrompt, decodeToon } from "../../../../utils/toon.parser";
import { aiGatewayClient } from "../../aiGateway.client";
import {
  reconcileAiUsage,
  releaseAiReservation,
  reserveAiUnits,
} from "../../aiQuota.service";
import { RESUME_SUGGESTION_AGENT_CONFIG } from "./resumeSuggestion.config";

export const resumeSuggestionAgentSchema = z
  .object({
    mode: z.enum(["improver", "reviewer", "agent"]).default("improver"),
    resumeUri: z.string().trim().min(1).optional(),
    resumeText: z.string().trim().min(20).max(24000).optional(),
    jobDescription: z.string().trim().max(12000).optional(),
    query: z.string().trim().max(2000).optional(),
  })
  .refine((v) => Boolean(v.resumeUri || v.resumeText || v.query), {
    message: "Provide resumeUri, resumeText, or query",
  });

export type ResumeSuggestionAgentInput = z.infer<typeof resumeSuggestionAgentSchema>;

interface GatewayUsagePayload {
  model?: string;
  tokens_in?: number;
  tokens_out?: number;
}

function extractUsage(raw: Record<string, unknown>): GatewayUsagePayload {
  const usage = raw.usage as GatewayUsagePayload | undefined;
  return {
    model:
      (typeof usage?.model === "string" && usage.model) ||
      (typeof raw.model === "string" && raw.model) ||
      "gemini-2.5-flash",
    tokens_in:
      typeof usage?.tokens_in === "number"
        ? usage.tokens_in
        : typeof raw.tokens_in === "number"
          ? raw.tokens_in
          : 0,
    tokens_out:
      typeof usage?.tokens_out === "number"
        ? usage.tokens_out
        : typeof raw.tokens_out === "number"
          ? raw.tokens_out
          : 0,
  };
}

export async function runResumeSuggestionAgent(input: {
  collegeId: string;
  tenantUserId: string;
  data: ResumeSuggestionAgentInput;
}) {
  const db = await getTenantDb(input.collegeId);
  const requestId = crypto.randomUUID();
  const cfg = RESUME_SUGGESTION_AGENT_CONFIG;

  const reservation = await reserveAiUnits(db, {
    userId: input.tenantUserId,
    requestId,
    estimatedTokens: cfg.estimatedTokens,
    estimatedCostUsd: cfg.estimatedCostUsd,
  });

  const startedAt = Date.now();
  const meta = {
    requestId,
    collegeId: input.collegeId,
    userId: input.tenantUserId,
    sync: true,
  };

  try {
    let rawResult: Record<string, unknown>;
    let feature = `resume_suggestion_${input.data.mode}`;

    if (input.data.resumeUri && input.data.mode !== "agent") {
      const workflowName =
        input.data.mode === "reviewer" ? "resume-reviewer" : "resume-improver";
      rawResult = await aiGatewayClient.startWorkflowRun(
        workflowName,
        {
          resume_uri: input.data.resumeUri,
          ...(input.data.jobDescription
            ? { job_description: input.data.jobDescription }
            : {}),
        },
        meta
      );
    } else if (input.data.mode === "agent" && input.data.query && !input.data.resumeText) {
      rawResult = await aiGatewayClient.startWorkflowRun(
        "resume-agent",
        { query: input.data.query },
        meta
      );
    } else {
      feature = cfg.feature;
      const prompt = buildToonAgentPrompt({
        instruction: cfg.instruction,
        outputSchemaToon: cfg.outputSchemaToon,
        context: {
          job_description: input.data.jobDescription,
          resume: input.data.resumeText,
          focus_query: input.data.query,
        },
      });

      const gen = await aiGatewayClient.generate(
        {
          system_prompt: cfg.systemPrompt,
          prompt,
          max_tokens: cfg.maxTokens,
          temperature: cfg.temperature,
        },
        meta
      );

      const parsed = decodeToon<{
        summary: string;
        strengths: string[];
        suggestions: Array<{ category: string; issue: string; action: string }>;
        rewritten_bullets: Array<{ original: string; improved: string; reason: string }>;
      }>(gen.text);

      rawResult = {
        ...parsed,
        rawToon: gen.text,
        model: gen.model,
        tokens_in: gen.tokens_in,
        tokens_out: gen.tokens_out,
      };
    }

    const usageMeta = extractUsage(rawResult);
    const usage = await reconcileAiUsage(db, {
      reservationId: reservation.id,
      requestId,
      userId: input.tenantUserId,
      feature,
      provider: "google",
      model: usageMeta.model ?? "gemini-2.5-flash",
      tokensIn: usageMeta.tokens_in ?? 0,
      tokensOut: usageMeta.tokens_out ?? 0,
      latencyMs: Date.now() - startedAt,
    });

    return {
      mode: input.data.mode,
      suggestions: rawResult,
      usage,
    };
  } catch (err) {
    await releaseAiReservation(db, reservation.id);
    throw err;
  }
}
