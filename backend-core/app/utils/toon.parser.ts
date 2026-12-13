type JsonPrimitive = string | number | boolean | null;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUniformObjectArray(
  arr: unknown[]
): arr is Array<Record<string, JsonPrimitive>> {
  if (arr.length === 0 || !arr.every(isPlainObject)) return false;
  const firstKeys = Object.keys(arr[0]);
  if (firstKeys.length === 0) return false;
  return arr.every((row) => {
    const keys = Object.keys(row);
    return (
      keys.length === firstKeys.length &&
      firstKeys.every((k) => keys.includes(k) && !isPlainObject(row[k]) && !Array.isArray(row[k]))
    );
  });
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[,"\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseScalar(raw: string): JsonPrimitive {
  const v = raw.trim();
  if (v === "" || v === "null") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
    return v.slice(1, -1).replace(/""/g, '"');
  }
  return v;
}

/**
 * Encodes any JS object/array into TOON (Token-Oriented Object Notation).
 */
export function encodeToon(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);

  if (!isPlainObject(value)) {
    return `${pad}${escapeCsvCell(value)}`;
  }

  const lines: string[] = [];
  for (const [key, val] of Object.entries(value)) {
    if (val === undefined) continue;

    if (Array.isArray(val)) {
      if (isUniformObjectArray(val)) {
        const cols = Object.keys(val[0]);
        lines.push(`${pad}${key}[${val.length}]{${cols.join(",")}}:`);
        for (const row of val) {
          lines.push(
            `${pad}  ${cols.map((c) => escapeCsvCell(row[c])).join(",")}`
          );
        }
      } else {
        lines.push(`${pad}${key}[${val.length}]:`);
        for (const item of val) {
          if (isPlainObject(item)) {
            lines.push(`${pad}  -`);
            lines.push(encodeToon(item, indent + 2));
          } else {
            lines.push(`${pad}  - ${escapeCsvCell(item)}`);
          }
        }
      }
    } else if (isPlainObject(val)) {
      lines.push(`${pad}${key}:`);
      lines.push(encodeToon(val, indent + 1));
    } else if (typeof val === "string" && val.includes("\n")) {
      lines.push(`${pad}${key}:`);
      for (const sub of val.split(/\r?\n/)) {
        lines.push(`${pad}  ${sub}`);
      }
    } else {
      lines.push(`${pad}${key}: ${escapeCsvCell(val)}`);
    }
  }

  return lines.join("\n");
}

/**
 * Decodes a TOON response (including tabular arrays, list arrays, and nested objects)
 * back into a standard JS object.
 */
export function decodeToon<T = Record<string, unknown>>(raw: string): T {
  const cleaned = raw
    .replace(/^```toon\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const lines = cleaned.split(/\r?\n/);
  const root: Record<string, unknown> = {};

  interface StackFrame {
    indent: number;
    target: Record<string, unknown> | unknown[];
    columns?: string[];
  }

  const stack: StackFrame[] = [{ indent: -1, target: root }];

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const indent = rawLine.search(/\S/);
    const trimmed = rawLine.trim();

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }

    const top = stack[stack.length - 1];

    // Tabular array row: col1,col2,col3
    if (Array.isArray(top.target) && top.columns) {
      const cells = splitCsvRow(trimmed);
      const row: Record<string, unknown> = {};
      top.columns.forEach((col, idx) => {
        row[col] = parseScalar(cells[idx] ?? "");
      });
      top.target.push(row);
      continue;
    }

    // List array item: - value
    if (Array.isArray(top.target) && trimmed.startsWith("-")) {
      const itemVal = trimmed.slice(1).trim();
      top.target.push(itemVal ? parseScalar(itemVal) : {});
      continue;
    }

    if (!isPlainObject(top.target)) continue;

    // Tabular array header: key[N]{c1,c2}:
    const tableMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\[\d+\]\{([^}]+)\}:\s*$/);
    if (tableMatch) {
      const [, key, colsRaw] = tableMatch;
      const arr: unknown[] = [];
      top.target[key] = arr;
      stack.push({
        indent,
        target: arr,
        columns: colsRaw.split(",").map((c) => c.trim()),
      });
      continue;
    }

    // List array header: key[N]:
    const listMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\[\d+\]:\s*$/);
    if (listMatch) {
      const [, key] = listMatch;
      const arr: unknown[] = [];
      top.target[key] = arr;
      stack.push({ indent, target: arr });
      continue;
    }

    // Nested object or key: value
    const kvMatch = trimmed.match(/^([A-Za-z0-9_.-]+):(.*)$/);
    if (kvMatch) {
      const [, key, rest] = kvMatch;
      const valueStr = rest.trim();
      if (valueStr === "") {
        const child: Record<string, unknown> = {};
        top.target[key] = child;
        stack.push({ indent, target: child });
      } else {
        top.target[key] = parseScalar(valueStr);
      }
    }
  }

  return root as T;
}

/**
 * Helper for any agent to build a compact TOON prompt from structured context.
 */
export function buildToonAgentPrompt(input: {
  instruction: string;
  outputSchemaToon: string;
  context?: Record<string, unknown>;
}): string {
  return [
    input.instruction,
    "Reply ONLY in valid TOON format matching this schema (no JSON, no markdown fences, quote any cell containing commas):",
    input.outputSchemaToon,
    input.context ? `\ncontext:\n${encodeToon(input.context, 1)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}