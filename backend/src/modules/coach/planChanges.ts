/** What a coach's change did to a plan, per day (ADR 074). Same rule as the PWA's summary: shared/parity/coachChanges.json. */

export interface ChangeExercise {
  exerciseId: string;
  name: string;
  alternatives: string[];
  supersetGroup: string | null;
}

export interface ChangeDay {
  /** null = a new day. */
  id: string | null;
  name: string;
  optional: boolean;
  exercises: ChangeExercise[];
}

export interface DayChange {
  name: string;
  kind: "added" | "removed" | "changed";
  renamedFrom: string | null;
  added: string[];
  removed: string[];
  reordered: boolean;
  alternativesChanged: boolean;
  supersetsChanged: boolean;
  /** The new value when the day became extra (true) or regular (false); null = no change. */
  optional: boolean | null;
}

export interface PlanChanges {
  days: DayChange[];
  daysReordered: boolean;
  /** Exercises, their order or the set of days changed; anything else would show no difference between versions. */
  startsVersion: boolean;
  /** Former name of a plan with days that was renamed (a one-day plan has it in its day). Missing in older notices. */
  planRenamedFrom?: string;
}

/** The other exercise of a pair: group ids are arbitrary, the partner is what the user sees. */
const partnerOf = (day: ChangeDay, e: ChangeExercise): string | null =>
  (e.supersetGroup && day.exercises.find((o) => o.exerciseId !== e.exerciseId && o.supersetGroup === e.supersetGroup)?.exerciseId) || null;

function dayChange(before: ChangeDay, after: ChangeDay): DayChange {
  const old = new Map(before.exercises.map((e) => [e.exerciseId, e]));
  const now = new Set(after.exercises.map((e) => e.exerciseId));
  const kept = after.exercises.filter((e) => old.has(e.exerciseId));
  const keptBefore = before.exercises.filter((e) => now.has(e.exerciseId));
  return {
    name: after.name,
    kind: "changed",
    renamedFrom: before.name === after.name ? null : before.name,
    added: after.exercises.filter((e) => !old.has(e.exerciseId)).map((e) => e.name),
    removed: before.exercises.filter((e) => !now.has(e.exerciseId)).map((e) => e.name),
    reordered: kept.some((e, i) => e.exerciseId !== keptBefore[i]!.exerciseId),
    alternativesChanged: kept.some((e) => e.alternatives.join() !== old.get(e.exerciseId)!.alternatives.join()),
    supersetsChanged: kept.some((e) => partnerOf(after, e) !== partnerOf(before, old.get(e.exerciseId)!)),
    optional: before.optional === after.optional ? null : after.optional,
  };
}

const whole = (day: ChangeDay, kind: "added" | "removed"): DayChange => ({
  name: day.name,
  kind,
  renamedFrom: null,
  added: kind === "added" ? day.exercises.map((e) => e.name) : [],
  removed: [],
  reordered: false,
  alternativesChanged: false,
  supersetsChanged: false,
  optional: null,
});

const movesExercises = (c: DayChange) => c.kind !== "changed" || c.added.length > 0 || c.removed.length > 0 || c.reordered;

export function planChanges(before: readonly ChangeDay[], after: readonly ChangeDay[]): PlanChanges {
  const old = new Map(before.map((d) => [d.id, d]));
  const now = new Set(after.map((d) => d.id));
  const days = after.flatMap((d) => {
    const was = d.id === null ? undefined : old.get(d.id);
    if (!was) return [whole(d, "added")];
    const c = dayChange(was, d);
    const same =
      !movesExercises(c) && c.renamedFrom === null && !c.alternativesChanged && !c.supersetsChanged && c.optional === null;
    return same ? [] : [c];
  });
  days.push(...before.filter((d) => !now.has(d.id)).map((d) => whole(d, "removed")));
  const order = (list: readonly ChangeDay[], other: ReadonlySet<string | null>) =>
    list.filter((d) => d.id !== null && other.has(d.id)).map((d) => d.id).join();
  return {
    days,
    daysReordered: order(before, now) !== order(after, new Set(old.keys())),
    startsVersion: days.some(movesExercises),
  };
}
