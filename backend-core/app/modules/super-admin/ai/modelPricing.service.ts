import { z } from "zod";
import { platformDb } from "../../../config/database";

export const createAiPricingSchema = z.object({
  provider: z.string().trim().min(1),
  model: z.string().trim().min(1),
  pricingVersion: z.string().trim().min(1),
  currency: z.string().trim().min(3).max(3).default("USD"),
  inputPerMillion: z.number().nonnegative(),
  outputPerMillion: z.number().nonnegative(),
  cachedInputPerMillion: z.number().nonnegative().nullable().optional(),
  reasoningPerMillion: z.number().nonnegative().nullable().optional(),
});

export async function listAiModelPricing() {
  return platformDb
    .selectFrom("ai_model_prices")
    .select([
      "id",
      "provider",
      "model",
      "pricing_version",
      "currency",
      "input_per_million",
      "output_per_million",
      "cached_input_per_million",
      "reasoning_per_million",
      "effective_from",
      "effective_until",
    ])
    .orderBy("effective_from", "desc")
    .execute();
}

export async function createAiModelPricingVersion(rawInput: z.input<typeof createAiPricingSchema>) {
  const input = createAiPricingSchema.parse(rawInput);

  return platformDb
    .insertInto("ai_model_prices")
    .values({
      provider: input.provider,
      model: input.model,
      pricing_version: input.pricingVersion,
      currency: input.currency,
      input_per_million: input.inputPerMillion,
      output_per_million: input.outputPerMillion,
      cached_input_per_million: input.cachedInputPerMillion ?? null,
      reasoning_per_million: input.reasoningPerMillion ?? null,
      effective_from: new Date(),
    })
    .returning([
      "id",
      "provider",
      "model",
      "pricing_version",
      "currency",
      "input_per_million",
      "output_per_million",
      "effective_from",
    ])
    .executeTakeFirstOrThrow();
}

export async function retireAiModelPricing(pricingId: string) {
  const updated = await platformDb
    .updateTable("ai_model_prices")
    .set({ effective_until: new Date(), updated_at: new Date() })
    .where("id", "=", pricingId)
    .returning(["id", "model", "pricing_version", "effective_until"])
    .executeTakeFirst();

  if (!updated) throw new Error(`AI pricing record '${pricingId}' not found`);
  return updated;
}
