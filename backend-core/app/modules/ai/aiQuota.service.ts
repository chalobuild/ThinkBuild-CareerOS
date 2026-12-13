import type { Kysely } from "kysely";
import { platformDb } from "../../config/database";
import type { TenantDatabase } from "../../database/tenant";

export interface TenantAiQuotaPolicy {
  unitsPerUser: number;
  tokensPerUnit: number;
  periodType: "daily" | "monthly";
  maxCostUsdPerUser: number | null;
  isHardLimit: boolean;
}

const DEFAULT_TENANT_AI_QUOTA: TenantAiQuotaPolicy = {
  unitsPerUser: 100,
  tokensPerUnit: 1000,
  periodType: "monthly",
  maxCostUsdPerUser: 2.0,
  isHardLimit: true,
};

export class AiQuotaExceededError extends Error {
  statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = "AiQuotaExceededError";
  }
}

function getPeriodWindow(periodType: "daily" | "monthly") {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  if (periodType === "daily") {
    end.setUTCDate(end.getUTCDate() + 1);
  } else {
    start.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1);
  }
  return { start, end };
}

export async function getTenantAiQuotaPolicy(
  db: Kysely<TenantDatabase>
): Promise<TenantAiQuotaPolicy> {
  const settings = await db
    .selectFrom("college_settings")
    .select(["configuration"])
    .executeTakeFirst();

  const cfg = (settings?.configuration ?? {}) as { aiQuota?: Partial<TenantAiQuotaPolicy> };
  return {
    unitsPerUser: cfg.aiQuota?.unitsPerUser ?? DEFAULT_TENANT_AI_QUOTA.unitsPerUser,
    tokensPerUnit: cfg.aiQuota?.tokensPerUnit ?? DEFAULT_TENANT_AI_QUOTA.tokensPerUnit,
    periodType: cfg.aiQuota?.periodType ?? DEFAULT_TENANT_AI_QUOTA.periodType,
    maxCostUsdPerUser:
      cfg.aiQuota?.maxCostUsdPerUser !== undefined
        ? cfg.aiQuota.maxCostUsdPerUser
        : DEFAULT_TENANT_AI_QUOTA.maxCostUsdPerUser,
    isHardLimit: cfg.aiQuota?.isHardLimit ?? DEFAULT_TENANT_AI_QUOTA.isHardLimit,
  };
}

async function ensureUserLimitAndCounter(
  trx: Kysely<TenantDatabase>,
  userId: string,
  policy: TenantAiQuotaPolicy
) {
  let limit = await trx
    .selectFrom("ai_usage_limits")
    .selectAll()
    .where("scope_type", "=", "user")
    .where("scope_key", "=", userId)
    .where("feature", "=", "*")
    .where("status", "=", "active")
    .executeTakeFirst();

  const maxTokens = String(policy.unitsPerUser * policy.tokensPerUnit);

  if (!limit) {
    limit = await trx
      .insertInto("ai_usage_limits")
      .values({
        scope_type: "user",
        scope_key: userId,
        feature: "*",
        period_type: policy.periodType,
        max_tokens: maxTokens,
        max_cost_usd: policy.maxCostUsdPerUser !== null ? String(policy.maxCostUsdPerUser) : null,
        is_hard_limit: policy.isHardLimit,
        status: "active",
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  const { start, end } = getPeriodWindow(policy.periodType);

  let counter = await trx
    .selectFrom("ai_usage_counters")
    .selectAll()
    .where("limit_id", "=", limit.id)
    .where("period_start", "=", start)
    .forUpdate()
    .executeTakeFirst();

  if (!counter) {
    counter = await trx
      .insertInto("ai_usage_counters")
      .values({
        limit_id: limit.id,
        period_start: start,
        period_end: end,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  return { limit, counter, policy };
}

export async function getUserQuotaStatus(
  db: Kysely<TenantDatabase>,
  userId: string
) {
  const policy = await getTenantAiQuotaPolicy(db);
  return db.transaction().execute(async (trx) => {
    const { limit, counter } = await ensureUserLimitAndCounter(trx, userId, policy);
    const maxTokens = Number(limit.max_tokens ?? policy.unitsPerUser * policy.tokensPerUnit);
    const consumedTokens = Number(counter.consumed_tokens);
    const reservedTokens = Number(counter.reserved_tokens);
    const remainingTokens = Math.max(0, maxTokens - consumedTokens - reservedTokens);

    return {
      periodType: policy.periodType,
      periodStart: counter.period_start,
      periodEnd: counter.period_end,
      tokensPerUnit: policy.tokensPerUnit,
      allocatedUnits: Math.floor(maxTokens / policy.tokensPerUnit),
      consumedUnits: Math.ceil(consumedTokens / policy.tokensPerUnit),
      reservedUnits: Math.ceil(reservedTokens / policy.tokensPerUnit),
      remainingUnits: Math.floor(remainingTokens / policy.tokensPerUnit),
      consumedCostUsd: Number(counter.consumed_cost_usd),
      maxCostUsd: limit.max_cost_usd ? Number(limit.max_cost_usd) : null,
    };
  });
}

export async function reserveAiUnits(
  db: Kysely<TenantDatabase>,
  input: {
    userId: string;
    requestId: string;
    estimatedTokens: number;
    estimatedCostUsd: number;
  }
) {
  const policy = await getTenantAiQuotaPolicy(db);
  return db.transaction().execute(async (trx) => {
    const { limit, counter } = await ensureUserLimitAndCounter(trx, input.userId, policy);

    const maxTokens = Number(limit.max_tokens ?? 0);
    const usedTokens = Number(counter.consumed_tokens) + Number(counter.reserved_tokens);

    if (limit.is_hard_limit && maxTokens > 0 && usedTokens + input.estimatedTokens > maxTokens) {
      throw new AiQuotaExceededError(
        `AI unit quota exceeded (${Math.floor(usedTokens / policy.tokensPerUnit)}/${Math.floor(maxTokens / policy.tokensPerUnit)} units used)`
      );
    }

    const maxCost = limit.max_cost_usd ? Number(limit.max_cost_usd) : null;
    const usedCost = Number(counter.consumed_cost_usd) + Number(counter.reserved_cost_usd);
    if (limit.is_hard_limit && maxCost !== null && usedCost + input.estimatedCostUsd > maxCost) {
      throw new AiQuotaExceededError("AI monthly USD cost limit reached");
    }

    await trx
      .updateTable("ai_usage_counters")
      .set({
        reserved_tokens: String(Number(counter.reserved_tokens) + input.estimatedTokens),
        reserved_requests: String(Number(counter.reserved_requests) + 1),
        reserved_cost_usd: String(usedCost + input.estimatedCostUsd - Number(counter.consumed_cost_usd)),
        updated_at: new Date(),
      })
      .where("id", "=", counter.id)
      .execute();

    const reservation = await trx
      .insertInto("ai_usage_reservations")
      .values({
        counter_id: counter.id,
        request_id: input.requestId,
        reserved_tokens: String(input.estimatedTokens),
        reserved_requests: "1",
        reserved_cost_usd: String(input.estimatedCostUsd),
        status: "reserved",
        expires_at: new Date(Date.now() + 2 * 60 * 1000),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return reservation;
  });
}

export async function calculateModelCostUsd(input: {
  provider: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
}) {
  const price = await platformDb
    .selectFrom("ai_model_prices")
    .selectAll()
    .where("provider", "=", input.provider)
    .where("model", "=", input.model)
    .where("effective_until", "is", null)
    .orderBy("effective_from", "desc")
    .executeTakeFirst();

  if (!price) {
    return {
      costUsd: input.tokensIn * 0.00000015 + input.tokensOut * 0.0000006,
      pricingVersion: "default-v1",
    };
  }

  const inRate = Number(price.input_per_million) / 1_000_000;
  const outRate = Number(price.output_per_million) / 1_000_000;
  return {
    costUsd: input.tokensIn * inRate + input.tokensOut * outRate,
    pricingVersion: price.pricing_version,
  };
}

export async function reconcileAiUsage(
  db: Kysely<TenantDatabase>,
  input: {
    reservationId: string;
    requestId: string;
    userId: string;
    feature: string;
    provider: string;
    model: string;
    tokensIn: number;
    tokensOut: number;
    latencyMs: number;
    conversationId?: string | null;
  }
) {
  const { costUsd, pricingVersion } = await calculateModelCostUsd({
    provider: input.provider,
    model: input.model,
    tokensIn: input.tokensIn,
    tokensOut: input.tokensOut,
  });

  const totalTokens = input.tokensIn + input.tokensOut;

  return db.transaction().execute(async (trx) => {
    const resRow = await trx
      .selectFrom("ai_usage_reservations")
      .selectAll()
      .where("id", "=", input.reservationId)
      .forUpdate()
      .executeTakeFirstOrThrow();

    const counter = await trx
      .selectFrom("ai_usage_counters")
      .selectAll()
      .where("id", "=", resRow.counter_id)
      .forUpdate()
      .executeTakeFirstOrThrow();

    await trx
      .updateTable("ai_usage_counters")
      .set({
        consumed_tokens: String(Number(counter.consumed_tokens) + totalTokens),
        consumed_requests: String(Number(counter.consumed_requests) + 1),
        consumed_cost_usd: String(Number(counter.consumed_cost_usd) + costUsd),
        reserved_tokens: String(
          Math.max(0, Number(counter.reserved_tokens) - Number(resRow.reserved_tokens))
        ),
        reserved_requests: String(
          Math.max(0, Number(counter.reserved_requests) - Number(resRow.reserved_requests))
        ),
        reserved_cost_usd: String(
          Math.max(0, Number(counter.reserved_cost_usd) - Number(resRow.reserved_cost_usd))
        ),
        updated_at: new Date(),
      })
      .where("id", "=", counter.id)
      .execute();

    await trx
      .updateTable("ai_usage_reservations")
      .set({ status: "reconciled", reconciled_at: new Date(), updated_at: new Date() })
      .where("id", "=", resRow.id)
      .execute();

    await trx
      .insertInto("ai_usage_logs")
      .values({
        request_id: input.requestId,
        provider_call_id: input.requestId,
        user_id: input.userId,
        conversation_id: input.conversationId ?? null,
        feature: input.feature,
        provider: input.provider,
        model: input.model,
        input_tokens: input.tokensIn,
        output_tokens: input.tokensOut,
        estimated_cost_usd: costUsd.toFixed(6),
        pricing_version: pricingVersion,
        latency_ms: input.latencyMs,
        status: "succeeded",
      })
      .execute();

    return { totalTokens, costUsd };
  });
}

export async function releaseAiReservation(
  db: Kysely<TenantDatabase>,
  reservationId: string
) {
  return db.transaction().execute(async (trx) => {
    const resRow = await trx
      .selectFrom("ai_usage_reservations")
      .selectAll()
      .where("id", "=", reservationId)
      .forUpdate()
      .executeTakeFirst();

    if (!resRow || resRow.status !== "reserved") return;

    const counter = await trx
      .selectFrom("ai_usage_counters")
      .selectAll()
      .where("id", "=", resRow.counter_id)
      .forUpdate()
      .executeTakeFirst();

    if (counter) {
      await trx
        .updateTable("ai_usage_counters")
        .set({
          reserved_tokens: String(
            Math.max(0, Number(counter.reserved_tokens) - Number(resRow.reserved_tokens))
          ),
          reserved_requests: String(
            Math.max(0, Number(counter.reserved_requests) - Number(resRow.reserved_requests))
          ),
          reserved_cost_usd: String(
            Math.max(0, Number(counter.reserved_cost_usd) - Number(resRow.reserved_cost_usd))
          ),
          updated_at: new Date(),
        })
        .where("id", "=", counter.id)
        .execute();
    }

    await trx
      .updateTable("ai_usage_reservations")
      .set({ status: "released", updated_at: new Date() })
      .where("id", "=", resRow.id)
      .execute();
  });
}
