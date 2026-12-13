import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { AlumniProfileTable, TenantDatabase } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const alumniProfilesFieldsSchema = z.object({
  user_id: z.string(),
  degree: z.string().nullable(),
  graduation_year: z.number().int(),
  current_company: z.string().nullable(),
  current_role: z.string().nullable(),
  open_to_requests: z.boolean().optional(),
  monthly_request_limit: z.number().int().min(1).max(20).optional(),
  typical_reply_days: z.number().int().min(1).optional(),
  mentorship_topics: z.array(z.string()).optional(),
  verification_status: z.string().optional(),
  chat_access_status: z.string().optional(),
  status: z.string().optional(),
}).strict();

const updateAlumniProfilesSchema = z.object({
  degree: z.string().nullable().optional(),
  graduation_year: z.number().int().optional(),
  current_company: z.string().nullable().optional(),
  current_role: z.string().nullable().optional(),
  open_to_requests: z.boolean().optional(),
  monthly_request_limit: z.number().int().min(1).max(20).optional(),
  typical_reply_days: z.number().int().min(1).optional(),
  mentorship_topics: z.array(z.string()).optional(),
  verification_status: z.string().optional(),
  chat_access_status: z.string().optional(),
  status: z.string().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one alumni_profiles field must be provided",
});

export type CreateAlumniProfilesInput = z.input<typeof alumniProfilesFieldsSchema>;
export type UpdateAlumniProfilesInput = z.input<typeof updateAlumniProfilesSchema>;
export type AlumniProfile = Selectable<AlumniProfileTable>;

export class AlumniProfilesNotFoundError extends Error {
  constructor(id: string) {
    super(`alumni_profiles record '${id}' was not found`);
    this.name = "AlumniProfilesNotFoundError";
  }
}

export function createAlumniProfilesService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "alumni_profiles", {
    createSchema: alumniProfilesFieldsSchema,
    updateSchema: updateAlumniProfilesSchema,
    createFields: [
      "user_id",
      "degree",
      "graduation_year",
      "current_company",
      "current_role",
      "open_to_requests",
      "monthly_request_limit",
      "typical_reply_days",
      "mentorship_topics",
      "verification_status",
      "chat_access_status",
      "status",
    ],
    updateFields: [
      "degree",
      "graduation_year",
      "current_company",
      "current_role",
      "open_to_requests",
      "monthly_request_limit",
      "typical_reply_days",
      "mentorship_topics",
      "verification_status",
      "chat_access_status",
      "status",
    ],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new AlumniProfilesNotFoundError(id),
  });
}