import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, CollegeSettingsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const collegeSettingsFieldsSchema = z.object({
  college_id: z.string(),
  timezone: z.string().optional(),
  locale: z.string().optional(),
  allow_student_registration: z.boolean().optional(),
  require_staff_mfa: z.boolean().optional(),
  allow_custom_roles: z.boolean().optional(),
  authorization_version: z.union([z.string(), z.bigint()]).optional(),
  authentication_policy: z.json().optional(),
  configuration: z.json().optional(),
}).strict();
const updateCollegeSettingsSchema = z.object({
  college_id: z.string().optional(),
  timezone: z.string().optional(),
  locale: z.string().optional(),
  allow_student_registration: z.boolean().optional(),
  require_staff_mfa: z.boolean().optional(),
  allow_custom_roles: z.boolean().optional(),
  authorization_version: z.union([z.string(), z.bigint()]).optional(),
  authentication_policy: z.json().optional(),
  configuration: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one college settings field must be provided",
});

export type CreateCollegeSettingsInput = z.input<typeof collegeSettingsFieldsSchema>;
export type UpdateCollegeSettingsInput = z.input<typeof updateCollegeSettingsSchema>;
export type CollegeSettings = Selectable<CollegeSettingsTable>;
export type ListCollegeSettingsOptions = { limit?: number; offset?: number };

export class CollegeSettingsNotFoundError extends Error {
  constructor(id: string) {
    super(`college_settings record '${id}' was not found`);
    this.name = "CollegeSettingsNotFoundError";
  }
}

export function createCollegeSettingsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "college_settings", {
    createSchema: collegeSettingsFieldsSchema,
    updateSchema: updateCollegeSettingsSchema,
    createFields: ["college_id", "timezone", "locale", "allow_student_registration", "require_staff_mfa", "allow_custom_roles", "authorization_version", "authentication_policy", "configuration"],
    updateFields: ["college_id", "timezone", "locale", "allow_student_registration", "require_staff_mfa", "allow_custom_roles", "authorization_version", "authentication_policy", "configuration"],
    deletePolicy: { kind: "disabled" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new CollegeSettingsNotFoundError(id),
  });
}
