/** Plan versions (ADR 046). Identical in mobile/src/domain/planVersion.ts; fixture shared/parity/planWorkoutVersion.json. */

/** "Wersja N" for a plan card; null on the first version. */
export function planVersionLabel(currentVersion: number | undefined): string | null {
  return currentVersion && currentVersion > 1 ? `Wersja ${currentVersion}` : null;
}

/**
 * Plan version a workout belongs to. A stored number wins. A workout from before versions (null) belongs to the
 * newest version created at or before its date; earlier than all of them (or no version rows) it belongs to the oldest
 * one, version 1 when there are none.
 */
export function workoutPlanVersionOf(
  workout: { workoutPlanVersion: number | null; workoutDate: string },
  versions: { version: number; createdAt: string }[],
): number {
  if (workout.workoutPlanVersion != null) return workout.workoutPlanVersion;
  if (versions.length === 0) return 1;
  const at = Date.parse(workout.workoutDate);
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  let found = sorted[0]!.version;
  for (const v of sorted) if (Date.parse(v.createdAt) <= at) found = v.version;
  return found;
}

export interface VersionSummary {
  version: number;
  isCurrent: boolean;
  /** When the version was created. */
  from: string;
  /** When the next version was created; null while nothing newer exists. */
  to: string | null;
  workoutCount: number;
  setCount: number;
  lastWorkoutDate: string | null;
}

/**
 * One row of the "Wersje" list: the current version first, then the older ones newest first. A version is current from
 * its creation until the next version starts. Pure; identical in both clients (fixture planVersionSummary.json).
 */
export function versionSummaries(
  versions: readonly { version: number; createdAt: string; isCurrent: boolean; workouts: readonly { workoutDate: string; setCount: number }[] }[],
): VersionSummary[] {
  const byNumber = [...versions].sort((a, b) => a.version - b.version);
  return byNumber
    .map((v, i): VersionSummary => {
      const dates = v.workouts.map((w) => w.workoutDate).sort((a, b) => Date.parse(b) - Date.parse(a));
      return {
        version: v.version,
        isCurrent: v.isCurrent,
        from: v.createdAt,
        to: byNumber[i + 1]?.createdAt ?? null,
        workoutCount: v.workouts.length,
        setCount: v.workouts.reduce((s, w) => s + w.setCount, 0),
        lastWorkoutDate: dates[0] ?? null,
      };
    })
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.version - a.version);
}

function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return `${n} ${one}`;
  const last = n % 10;
  const tens = n % 100;
  return `${n} ${last >= 2 && last <= 4 && !(tens >= 12 && tens <= 14) ? few : many}`;
}

/** "Brak treningów", "1 trening", "2 treningi", "5 treningów". */
export const workoutCountLabel = (n: number): string => (n === 0 ? "Brak treningów" : plural(n, "trening", "treningi", "treningów"));

/** "1 seria", "2 serie", "5 serii". */
export const setCountLabel = (n: number): string => plural(n, "seria", "serie", "serii");

/** "od 10 sty" for the current version, "10 sty do 1 lut" for a closed one, one date when both fall on a day. `fmt` formats a day. */
export function versionRangeLabel(from: string, to: string | null, fmt: (iso: string) => string): string {
  const start = fmt(from);
  if (to === null) return `od ${start}`;
  const end = fmt(to);
  return start === end ? start : `${start} do ${end}`;
}

/** A version or edit date, e.g. "9 gru 2026". */
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}
