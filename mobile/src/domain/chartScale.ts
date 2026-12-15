/**
 * Axis math for the progress chart. The PWA has the same module in
 * `frontend/src/utils/chartScale.ts`; both are checked by `shared/parity/chartScale.json`.
 */
export type ChartRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

export const CHART_RANGES: Array<{ key: ChartRange; label: string }> = [
  { key: "1M", label: "1M" },
  { key: "3M", label: "3M" },
  { key: "6M", label: "6M" },
  { key: "1Y", label: "1R" },
  { key: "ALL", label: "Wszystko" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<ChartRange, number> = { "1M": 30, "3M": 91, "6M": 182, "1Y": 365, ALL: Infinity };
const STEP_MULTIPLIERS = [1, 2, 2.5, 5, 10];

const clean = (n: number) => Number(n.toFixed(10));

/** Points whose date falls within the last `range` days before `now`. */
export function filterByRange<T extends { workoutDate: string }>(points: T[], range: ChartRange, now: number): T[] {
  const cutoff = now - RANGE_DAYS[range] * DAY_MS;
  return points.filter((p) => Date.parse(p.workoutDate) >= cutoff);
}

/** At most `maxTicks` evenly spaced round values (step 1/2/2.5/5 x 10^n) covering [min, max]; never below 0 for non-negative data. */
export function niceTicks(min: number, max: number, maxTicks = 5): number[] {
  let lo = min;
  let hi = max;
  if (lo === hi) {
    const pad = Math.abs(lo) * 0.05 || 0.5;
    lo -= pad;
    hi += pad;
  }
  if (min >= 0) lo = Math.max(0, lo);
  const raw = (hi - lo) / (maxTicks - 1);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (let m = 0; ; m++) {
    const step = STEP_MULTIPLIERS[m % STEP_MULTIPLIERS.length]! * magnitude * 10 ** Math.floor(m / STEP_MULTIPLIERS.length);
    if (step < raw) continue;
    const first = Math.floor(clean(lo / step)) * step;
    const last = Math.ceil(clean(hi / step)) * step;
    const count = Math.round((last - first) / step) + 1;
    if (count <= maxTicks) return Array.from({ length: count }, (_, i) => clean(first + i * step));
  }
}

/** `count` evenly spaced timestamps from start to end (inclusive); one when they are equal. */
export function timeTicks(start: number, end: number, count = 4): number[] {
  if (start === end) return [start];
  return Array.from({ length: count }, (_, i) => Math.round(start + ((end - start) * i) / (count - 1)));
}

/** Axis dates show the month and year once the span is longer than about half a year. */
export function dateLabelFormat(spanMs: number): "day" | "month" {
  return spanMs > 182 * DAY_MS ? "month" : "day";
}

export function formatAxisDate(ms: number, format: "day" | "month"): string {
  return new Date(ms).toLocaleDateString(
    "pl-PL",
    format === "day" ? { day: "numeric", month: "short" } : { month: "short", year: "2-digit" },
  );
}

/**
 * Index of the point whose plot X is nearest to `x` (ties go to the earlier point); -1 when there are none.
 * `xs` are the points' plot X coordinates in ascending order.
 */
export function nearestPointIndex(xs: number[], x: number): number {
  let best = -1;
  let bestDist = Infinity;
  xs.forEach((px, i) => {
    const d = Math.abs(px - x);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
}

/**
 * Converts an X offset inside the rendered SVG box (CSS px / dp) to viewBox units (viewBox is 100 wide),
 * allowing for the horizontal letterboxing of `preserveAspectRatio="xMidYMid meet"`.
 */
export function toViewX(localX: number, width: number, height: number, viewHeight: number): number {
  const scale = Math.min(width / 100, height / viewHeight);
  return (localX - (width - 100 * scale) / 2) / scale;
}

/** Scrub readout date: day, short month and year. */
export function formatScrubDate(ms: number): string {
  return new Date(ms).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}
