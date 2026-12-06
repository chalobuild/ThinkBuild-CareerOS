import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";
import { z } from "zod";
import { config } from "../../config/config";
import { createTenantDatabaseConnection, platformDb } from "../../config/database";

const emailHmac = (email: string) =>
  crypto.createHmac("sha256", config.HMAC_SECRET).update(email.trim().toLowerCase()).digest("hex");

export const preCreateStudentSchema = z.object({
  collegeId: z.uuid(),
  email: z.email(),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().default(""),
  enrollmentNumber: z.string().trim().min(1).optional(),
  degree: z.string().trim().min(1).optional(),
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
  headline: z.string().trim().max(255).optional(),
});

export type PreCreateStudentInput = z.input<typeof preCreateStudentSchema>;

export interface BulkImportRowError {
  row: number;
  email?: string;
  error: string;
}

export interface BulkImportResult {
  totalRows: number;
  createdCount: number;
  existingCount: number;
  failedCount: number;
  errors: BulkImportRowError[];
}

async function resolveTenantDsn(collegeId: string): Promise<string> {
  const collegeDbMeta = await platformDb
    .selectFrom("college_databases")
    .select(["credentials_secret_ref", "status"])
    .where("college_id", "=", collegeId)
    .where("status", "=", "ready")
    .executeTakeFirst();

  if (!collegeDbMeta) {
    throw new Error(`College database for '${collegeId}' is not ready`);
  }

  const rawSecrets = await fs.readFile(config.LOCAL_SECRETS_FILE, "utf8");
  const dsn = (JSON.parse(rawSecrets) as Record<string, { dsn?: string }>)[
    collegeDbMeta.credentials_secret_ref
  ]?.dsn;
  if (!dsn) throw new Error("Tenant DSN not found");
  return dsn;
}

async function provisionStudentWithTenantDb(
  tenantDb: ReturnType<typeof createTenantDatabaseConnection>,
  rawInput: PreCreateStudentInput
) {
  const input = preCreateStudentSchema.parse(rawInput);
  const email = input.email.trim().toLowerCase();
  const lookup = emailHmac(email);

  // 1. Find or create platform identity + email identifier
  const identityId = await platformDb.transaction().execute(async (tx) => {
    const existing = await tx
      .selectFrom("identity_identifiers")
      .select("identity_id")
      .where("identifier_type", "=", "email")
      .where("lookup_hmac", "=", lookup)
      .where("revoked_at", "is", null)
      .executeTakeFirst();

    if (existing) return existing.identity_id;

    const identity = await tx
      .insertInto("identities")
      .values({
        first_name: input.firstName,
        last_name: input.lastName,
        avatar_url: "",
        status: "active",
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    await tx
      .insertInto("identity_identifiers")
      .values({
        identity_id: identity.id,
        identifier_type: "email",
        lookup_hmac: lookup,
        hmac_key_version: 1,
        is_primary: true,
      })
      .execute();

    return identity.id;
  });

  // 2. Find or create user + optional student_profile in the college's tenant DB
  const existingUser = await tenantDb
    .selectFrom("users")
    .select("id")
    .where("identity_id", "=", identityId)
    .executeTakeFirst();

  let tenantUserId: string;
  if (existingUser) {
    tenantUserId = existingUser.id;
  } else {
    const created = await tenantDb
      .insertInto("users")
      .values({
        identity_id: identityId,
        display_name: `${input.firstName} ${input.lastName}`.trim(),
        institutional_email: email,
        status: "active",
        joined_at: new Date(),
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    tenantUserId = created.id;
  }

  if (input.enrollmentNumber) {
    const existingProfile = await tenantDb
      .selectFrom("student_profiles")
      .select("id")
      .where("user_id", "=", tenantUserId)
      .executeTakeFirst();

    if (!existingProfile) {
      await tenantDb
        .insertInto("student_profiles")
        .values({
          user_id: tenantUserId,
          enrollment_number: input.enrollmentNumber,
          degree: input.degree ?? null,
          graduation_year: input.graduationYear ?? null,
          headline: input.headline ?? null,
          status: "active",
        })
        .execute();
    }
  }

  // 3. Find or create identity <-> college link in identity_tenants
  const existingMembership = await platformDb
    .selectFrom("identity_tenants")
    .select("id")
    .where("identity_id", "=", identityId)
    .where("college_id", "=", input.collegeId)
    .executeTakeFirst();

  if (existingMembership) {
    return {
      identityId,
      tenantUserId,
      membershipId: existingMembership.id,
      created: false,
    };
  }

  const membership = await platformDb
    .insertInto("identity_tenants")
    .values({
      identity_id: identityId,
      college_id: input.collegeId,
      tenant_user_id: tenantUserId,
      status: "active",
      joined_at: new Date(),
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return {
    identityId,
    tenantUserId,
    membershipId: membership.id,
    created: true,
  };
}

export async function preCreateStudent(rawInput: PreCreateStudentInput) {
  const input = preCreateStudentSchema.parse(rawInput);
  const dsn = await resolveTenantDsn(input.collegeId);
  const tenantDb = createTenantDatabaseConnection(dsn);
  try {
    return await provisionStudentWithTenantDb(tenantDb, input);
  } finally {
    await tenantDb.destroy();
  }
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function mapRawRowToStudent(
  collegeId: string,
  row: Record<string, unknown>
): PreCreateStudentInput {
  const normalized: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    normalized[normalizeHeader(k)] = v;
  }

  const email = normalized.email ?? normalized.student_email ?? normalized.email_address;
  const fullName =
    typeof normalized.full_name === "string"
      ? normalized.full_name.trim()
      : typeof normalized.name === "string"
        ? normalized.name.trim()
        : "";
  const [splitFirst, ...splitRest] = fullName ? fullName.split(/\s+/) : [];

  const firstName =
    normalized.first_name ?? normalized.firstname ?? splitFirst ?? "";
  const lastName =
    normalized.last_name ?? normalized.lastname ?? (splitRest.join(" ") || "");

  return {
    collegeId,
    email: typeof email === "string" ? email : String(email ?? ""),
    firstName: typeof firstName === "string" ? firstName : String(firstName ?? ""),
    lastName: typeof lastName === "string" ? lastName : String(lastName ?? ""),
    enrollmentNumber:
      normalized.enrollment_number !== undefined &&
      normalized.enrollment_number !== null &&
      String(normalized.enrollment_number).trim() !== ""
        ? String(normalized.enrollment_number).trim()
        : undefined,
    degree:
      normalized.degree !== undefined &&
      normalized.degree !== null &&
      String(normalized.degree).trim() !== ""
        ? String(normalized.degree).trim()
        : undefined,
    graduationYear:
      normalized.graduation_year !== undefined &&
      normalized.graduation_year !== null &&
      String(normalized.graduation_year).trim() !== ""
        ? Number(normalized.graduation_year)
        : undefined,
    headline:
      normalized.headline !== undefined &&
      normalized.headline !== null &&
      String(normalized.headline).trim() !== ""
        ? String(normalized.headline).trim()
        : undefined,
  };
}

function cellValueToPrimitive(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("result" in value) return value.result ?? "";
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
  }
  return value;
}

async function parseExcelBuffer(
  buffer: Buffer
): Promise<Array<{ rowNumber: number; data: Record<string, unknown> }>> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("Excel file does not contain any worksheets");
  }

  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    headers[colNumber] = String(cellValueToPrimitive(cell.value) ?? "").trim();
  });

  if (headers.filter(Boolean).length === 0) {
    throw new Error("Excel header row (row 1) is empty");
  }

  const rows: Array<{ rowNumber: number; data: Record<string, unknown> }> = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Record<string, unknown> = {};
    let hasValue = false;

    for (let col = 1; col < headers.length; col++) {
      const header = headers[col];
      if (!header) continue;
      const val = cellValueToPrimitive(row.getCell(col).value);
      if (val !== "" && val !== null && val !== undefined) {
        hasValue = true;
      }
      record[header] = val;
    }

    if (hasValue) {
      rows.push({ rowNumber, data: record });
    }
  });

  return rows;
}

function parseCsvBuffer(
  buffer: Buffer
): Array<{ rowNumber: number; data: Record<string, unknown> }> {
  const records = parseCsv(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<Record<string, unknown>>;

  return records.map((data, idx) => ({
    rowNumber: idx + 2,
    data,
  }));
}

export async function bulkImportStudentsFromFile(input: {
  collegeId: string;
  fileBuffer: Buffer;
  originalName: string;
}): Promise<BulkImportResult> {
  z.uuid().parse(input.collegeId);

  const lowerName = input.originalName.toLowerCase();
  const rows = lowerName.endsWith(".csv")
    ? parseCsvBuffer(input.fileBuffer)
    : await parseExcelBuffer(input.fileBuffer);

  if (rows.length === 0) {
    return {
      totalRows: 0,
      createdCount: 0,
      existingCount: 0,
      failedCount: 0,
      errors: [],
    };
  }

  const dsn = await resolveTenantDsn(input.collegeId);
  const tenantDb = createTenantDatabaseConnection(dsn);

  let createdCount = 0;
  let existingCount = 0;
  const errors: BulkImportRowError[] = [];

  try {
    for (const row of rows) {
      const mapped = mapRawRowToStudent(input.collegeId, row.data);
      try {
        const res = await provisionStudentWithTenantDb(tenantDb, mapped);
        if (res.created) {
          createdCount++;
        } else {
          existingCount++;
        }
      } catch (err) {
        errors.push({
          row: row.rowNumber,
          email: typeof mapped.email === "string" ? mapped.email : undefined,
          error: err instanceof Error ? err.message : "Failed to import row",
        });
      }
    }
  } finally {
    await tenantDb.destroy();
  }

  return {
    totalRows: rows.length,
    createdCount,
    existingCount,
    failedCount: errors.length,
    errors,
  };
}
