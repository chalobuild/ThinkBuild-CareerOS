import { z } from "zod";
import { getTenantDb } from "../../database/tenantDb.helper";
import { getTenantAiQuotaPolicy } from "./aiQuota.service";

export const updateTenantAiQuotaSchema = z.object({
  unitsPerUser: z.number().int().min(1).max(100000),
  tokensPerUnit: z.number().int().min(100).max(10000).default(1000),
  periodType: z.enum(["daily", "monthly"]).default("monthly"),
  maxCostUsdPerUser: z.number().min(0).nullable().optional(),
  isHardLimit: z.boolean().default(true),
});

export async function getTenantAiQuotaAndUsage(collegeId: string) {
  const db = await getTenantDb(collegeId);
  const [policy, usageByUser] = await Promise.all([
    getTenantAiQuotaPolicy(db),
    db
      .selectFrom("ai_usage_logs as l")
      .innerJoin("users as u", "u.id", "l.user_id")
      .select((eb) => [
        "u.id as user_id",
        "u.display_name",
        "u.institutional_email",
        eb.fn.count<string>("l.id").as("requests"),
        eb.fn.sum<string>("l.input_tokens").as("input_tokens"),
        eb.fn.sum<string>("l.output_tokens").as("output_tokens"),
        eb.fn.sum<string>("l.estimated_cost_usd").as("total_cost_usd"),
      ])
      .groupBy(["u.id", "u.display_name", "u.institutional_email"])
      .execute(),
  ]);

  return { policy, usageByUser };
}

export async function updateTenantAiQuota(
  collegeId: string,
  data: z.infer<typeof updateTenantAiQuotaSchema>
) {
  const db = await getTenantDb(collegeId);
  const settings = await db
    .selectFrom("college_settings")
    .select(["id", "configuration"])
    .executeTakeFirstOrThrow();

  const nextConfig = {
    ...((settings.configuration ?? {}) as Record<string, unknown>),
    aiQuota: data,
  };

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("college_settings")
      .set({ configuration: JSON.stringify(nextConfig), updated_at: new Date() })
      .where("id", "=", settings.id)
      .execute();

    // Propagate new unit cap to all existing user limits in this tenant
    await trx
      .updateTable("ai_usage_limits")
      .set({
        period_type: data.periodType,
        max_tokens: String(data.unitsPerUser * data.tokensPerUnit),
        max_cost_usd:
          data.maxCostUsdPerUser !== undefined && data.maxCostUsdPerUser !== null
            ? String(data.maxCostUsdPerUser)
            : null,
        is_hard_limit: data.isHardLimit,
        updated_at: new Date(),
      })
      .where("scope_type", "=", "user")
      .where("feature", "=", "*")
      .execute();
  });

  return data;
}