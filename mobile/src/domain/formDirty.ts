/**
 * Whether a form differs from its starting values (#330). Pure logic shared with the PWA
 * (`frontend/src/utils/formDirty.ts`, fixtures in `shared/parity/formDirty.json`): keep the two copies identical.
 * Text is trimmed and null, undefined and "" are the same, so retyping or clearing back to the start is clean again.
 */
function normalize(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as object).sort()) {
      const v = normalize((value as Record<string, unknown>)[key]);
      if (v !== null) out[key] = v;
    }
    return out;
  }
  return value;
}

export function isFormDirty(initial: unknown, current: unknown): boolean {
  return JSON.stringify(normalize(initial)) !== JSON.stringify(normalize(current));
}
