// app/modules/ai/ai.controller.ts
import crypto from "node:crypto";
import type { NextFunction, Response } from "express";
import { z } from "zod";
import { getTenantDb } from "../../database/tenantDb.helper";
import type { TenantAuthRequest } from "../auth/tenantAuth.middleware";
import { aiGatewayClient } from "./aiGateway.client";
import {
  getUserQuotaStatus,
  reconcileAiUsage,
  releaseAiReservation,
  reserveAiUnits,
} from "./aiQuota.service";
import {
  resumeSuggestionAgentSchema,
  runResumeSuggestionAgent,
} from "./agents";

const generateSchema = z.object({
  feature: z.string().trim().min(1).default("general"),
  prompt: z.string().trim().min(1).max(16000),
  systemPrompt: z.string().trim().max(4000).optional(),
  model: z.string().trim().optional(),
  maxTokens: z.number().int().min(64).max(8192).default(1024),
  temperature: z.number().min(0).max(2).default(0.4),
});

export async function getAiQuotaController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const db = await getTenantDb(req.auth.collegeId);
    const quota = await getUserQuotaStatus(db, req.auth.tenantUserId);
    return res.status(200).json({ success: true, data: quota });
  } catch (err) {
    next(err);
  }
}

export async function generateAiController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const db = await getTenantDb(req.auth.collegeId);
    const requestId = crypto.randomUUID();
    const estimatedTokens = parsed.data.maxTokens + Math.ceil(parsed.data.prompt.length / 4);

    const reservation = await reserveAiUnits(db, {
      userId: req.auth.tenantUserId,
      requestId,
      estimatedTokens,
      estimatedCostUsd: 0.002,
    });

    const startedAt = Date.now();
    try {
      const result = await aiGatewayClient.generate(
        {
          model: parsed.data.model,
          system_prompt: parsed.data.systemPrompt,
          prompt: parsed.data.prompt,
          max_tokens: parsed.data.maxTokens,
          temperature: parsed.data.temperature,
        },
        {
          requestId,
          collegeId: req.auth.collegeId,
          userId: req.auth.tenantUserId,
        }
      );

      const usage = await reconcileAiUsage(db, {
        reservationId: reservation.id,
        requestId,
        userId: req.auth.tenantUserId,
        feature: parsed.data.feature,
        provider: "google",
        model: result.model || "gemini-2.5-flash",
        tokensIn: result.tokens_in ?? 0,
        tokensOut: result.tokens_out ?? 0,
        latencyMs: Date.now() - startedAt,
      });

      return res.status(200).json({
        success: true,
        data: {
          text: result.text,
          model: result.model,
          cached: result.cached ?? false,
          usage,
        },
      });
    } catch (err) {
      await releaseAiReservation(db, reservation.id);
      throw err;
    }
  } catch (err) {
    next(err);
  }
}

export async function resumeSuggestionAgentController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) return res.status(401).json({ success: false, error: "Unauthorized" });
    const parsed = resumeSuggestionAgentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.flatten() });
    }

    const data = await runResumeSuggestionAgent({
      collegeId: req.auth.collegeId,
      tenantUserId: req.auth.tenantUserId,
      data: parsed.data,
    });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}