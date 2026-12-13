import type { Kysely, Selectable } from "kysely";
import { z } from "zod";

import type { TenantDatabase, DepartmentsTable } from "../../../database/tenant";
import { createTenantIdTableService } from "../tenantIdTable.service";

const departmentsFieldsSchema = z.object({
  parent_department_id: z.string().nullable(),
  name: z.string(),
  code: z.string(),
  department_type: z.string(),
  description: z.string().nullable(),
  status: z.string().optional(),
  metadata: z.json().optional(),
}).strict();
const updateDepartmentsSchema = z.object({
  parent_department_id: z.string().nullable().optional(),
  name: z.string().optional(),
  code: z.string().optional(),
  department_type: z.string().optional(),
  description: z.string().nullable().optional(),
  status: z.string().optional(),
  metadata: z.json().optional(),
}).strict().refine((fields) => Object.keys(fields).length > 0, {
  message: "At least one departments field must be provided",
});

export type CreateDepartmentsInput = z.input<typeof departmentsFieldsSchema>;
export type UpdateDepartmentsInput = z.input<typeof updateDepartmentsSchema>;
export type Departments = Selectable<DepartmentsTable>;
export type ListDepartmentsOptions = { limit?: number; offset?: number };

export class DepartmentsNotFoundError extends Error {
  constructor(id: string) {
    super(`departments record '${id}' was not found`);
    this.name = "DepartmentsNotFoundError";
  }
}

export function createDepartmentsService(db: Kysely<TenantDatabase>) {
  return createTenantIdTableService(db, "departments", {
    createSchema: departmentsFieldsSchema,
    updateSchema: updateDepartmentsSchema,
    createFields: ["parent_department_id", "name", "code", "department_type", "description", "status", "metadata"],
    updateFields: ["parent_department_id", "name", "code", "department_type", "description", "status", "metadata"],
    deletePolicy: { kind: "soft", field: "deleted_at" },
    immutable: false,
    hasUpdatedAt: true,
    notFoundError: (id) => new DepartmentsNotFoundError(id),
  });
}
