// SQL literal for one value read with a raw SELECT, as written into the backup file.
export function escapeSqlValue(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number" || typeof val === "bigint") return String(val);
  if (val instanceof Date) return `'${val.toISOString()}'::timestamp with time zone`;
  if (Array.isArray(val) && val.every((item) => item === null || typeof item !== "object")) {
    // text[] / enum[] column: Postgres array literal.
    if (val.length === 0) return "'{}'";
    return `'{${val.map((item) => `"${String(item).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")}}'`;
  }
  if (typeof val === "object") {
    // Decimal prints as a number; anything else (a Json column: object or array of objects) as JSON text.
    const str = String(val);
    if (str !== "[object Object]" && !isNaN(Number(str))) return str;
    return quote(JSON.stringify(val));
  }
  return quote(String(val));
}

const quote = (text: string) => `'${text.replace(/'/g, "''")}'`;
