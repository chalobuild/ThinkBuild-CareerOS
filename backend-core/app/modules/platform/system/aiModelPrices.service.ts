import {
  type Insertable,
  type Kysely,
  type Selectable,
  type Updateable,
} from "kysely";
import { z } from "zod";

import type { PlatformDatabase, AiModelPricesTable } from "../../../database";

const aiModelPricesFieldsSchema = z.object({
  provider: z.string().trim().min(1),
  model: z.string().trim().min(1),
  pricing_version: z.string().trim().min(1),
  currency: z.string().trim().min(1).optional(),
  input_per_million: z.union([z.string(), z.number()]),
  output_per_million: z.union([z.string(), z.number()]),
  cached_input_per_million: z.union([z.string(), z.number()]).nullable(),
  reasoning_per_million: z.union([z.string(), z.number()]).nullable(),
  effective_from: z.coerce.date(),
  effective_until: z.coerce.date().nullable(),
}).strict();
const updateAiModelPricesSchema = z.object({
  input_per_million: z.union([z.string(), z.number()]).optional(),
  output_per_million: z.union([z.string(), z.number()]).optional(),
  cached_input_per_million: z.union([z.string(), z.number()]).nullable().optional(),
  reasoning_per_million: z.union([z.string(), z.number()]).nullable().optional(),
  effective_until: z.coerce.date().nullable().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one ai model prices field must be provided",
});

const listAiModelPricesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

export type CreateAiModelPricesInput = z.input<typeof aiModelPricesFieldsSchema>;
export type UpdateAiModelPricesInput = z.input<typeof updateAiModelPricesSchema>;
export type ListAiModelPricesOptions = z.input<typeof listAiModelPricesSchema>;
export type AiModelPrices = Selectable<AiModelPricesTable>;

export class AiModelPricesNotFoundError extends Error {
  constructor(id: string) {
    super(`ai_model_prices record '${id}' was not found`);
    this.name = "AiModelPricesNotFoundError";
  }
}

export function createAiModelPricesService(db: Kysely<PlatformDatabase>) {
  return {
    async create(input: CreateAiModelPricesInput): Promise<AiModelPrices> {
      const record = aiModelPricesFieldsSchema.parse(input);
      const values: Insertable<AiModelPricesTable> = {
        provider: record.provider,
        model: record.model,
        pricing_version: record.pricing_version,
        currency: record.currency,
        input_per_million: record.input_per_million,
        output_per_million: record.output_per_million,
        cached_input_per_million: record.cached_input_per_million,
        reasoning_per_million: record.reasoning_per_million,
        effective_from: record.effective_from,
        effective_until: record.effective_until,
      };
      return db.insertInto("ai_model_prices").values(values).returningAll().executeTakeFirstOrThrow();
    },

    async getById(id: string): Promise<AiModelPrices> {
      const record = await db.selectFrom("ai_model_prices").selectAll().where("id", "=", id).executeTakeFirst();
      if (!record) throw new AiModelPricesNotFoundError(id);
      return record;
    },

    async list(options: ListAiModelPricesOptions = {}): Promise<AiModelPrices[]> {
      const { limit, offset } = listAiModelPricesSchema.parse(options);
      return db.selectFrom("ai_model_prices").selectAll().orderBy("id").limit(limit).offset(offset).execute();
    },

    async update(id: string, input: UpdateAiModelPricesInput): Promise<AiModelPrices> {
      const record = updateAiModelPricesSchema.parse(input);
      const changes: Updateable<AiModelPricesTable> = {
        ...(record.input_per_million === undefined ? {} : { input_per_million: record.input_per_million }),
        ...(record.output_per_million === undefined ? {} : { output_per_million: record.output_per_million }),
        ...(record.cached_input_per_million === undefined ? {} : { cached_input_per_million: record.cached_input_per_million }),
        ...(record.reasoning_per_million === undefined ? {} : { reasoning_per_million: record.reasoning_per_million }),
        ...(record.effective_until === undefined ? {} : { effective_until: record.effective_until }),
        updated_at: new Date(),
      };
      const updated = await db.updateTable("ai_model_prices").set(changes).where("id", "=", id).returningAll().executeTakeFirst();
      if (!updated) throw new AiModelPricesNotFoundError(id);
      return updated;
    },

    async delete(id: string): Promise<AiModelPrices> {
      const deleted = await db.deleteFrom("ai_model_prices").where("id", "=", id).returningAll().executeTakeFirst();
      if (!deleted) throw new AiModelPricesNotFoundError(id);
      return deleted;
    },
  };
}
