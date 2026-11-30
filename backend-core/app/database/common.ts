import type { ColumnType } from "kysely";

// pg defaults: numeric and bigint return strings; timestamptz returns Date.
// Configure pg's DATE parser (OID 1082) to return an ISO date string.
export type Timestamp = ColumnType<Date, Date | string, Date | string>;
export type GeneratedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;
export type NullableTimestamp = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
export type PgDate = ColumnType<string, string, string>;
export type NullablePgDate = ColumnType<string | null, string | null | undefined, string | null>;
export type PgBigInt = ColumnType<string, string | bigint, string | bigint>;
export type GeneratedPgBigInt = ColumnType<string, string | bigint | undefined, string | bigint>;
export type NullablePgBigInt = ColumnType<string | null, string | bigint | null | undefined, string | bigint | null>;
export type PgNumeric = ColumnType<string, string | number, string | number>;
export type GeneratedPgNumeric = ColumnType<string, string | number | undefined, string | number>;
export type NullablePgNumeric = ColumnType<string | null, string | number | null | undefined, string | number | null>;
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
// JSON.stringify explicitly on writes, especially arrays (node-pg otherwise encodes SQL arrays).
export type JsonColumn = ColumnType<JsonValue, string, string>;
export type GeneratedJsonColumn = ColumnType<JsonValue, string | undefined, string>;
export type NullableJsonColumn = ColumnType<JsonValue | null, string | null | undefined, string | null>;
// Default node-pg vector representation is text. Use pgvector.toSql or equivalent on writes.
export type VectorColumn = ColumnType<string, string, string>;
