/**
 * User-visible number with the Polish decimal comma ("116,7"), rounded to `maxDecimals` and without trailing zeros.
 * Identical in the PWA (`frontend/src/utils/numberFormat.ts`); fixture `shared/parity/numberFormat.json`.
 * Display only: values on the wire and in drafts keep the dot.
 */
export function formatNumber(value: number | string, maxDecimals = 2): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  const rounded = Number(n.toFixed(maxDecimals));
  return String(rounded === 0 ? 0 : rounded).replace(".", ",");
}
