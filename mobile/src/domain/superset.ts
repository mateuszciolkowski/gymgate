// Identical in the PWA (frontend/src/utils/superset.ts); fixture shared/parity/superset.json.
// Supersets (#341, "tylko oznaczenie"): two neighbouring exercises share a `supersetGroup` value and are shown as
// A1/A2 (B1/B2 for the next pair). Sets are saved as before; only the rest timer waits for the second exercise.

export interface SupersetItem {
  supersetGroup?: string | null;
}

type Groups = ReadonlyArray<string | null | undefined>;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const countOf = (groups: Groups) => {
  const counts = new Map<string, number>();
  for (const g of groups) if (g) counts.set(g, (counts.get(g) ?? 0) + 1);
  return counts;
};

/** Index of the first item of every valid pair: two neighbours with the same group that no other item uses. */
function pairStarts(groups: Groups): number[] {
  const counts = countOf(groups);
  const starts: number[] = [];
  for (let i = 0; i + 1 < groups.length; i++) {
    const g = groups[i];
    if (g && groups[i + 1] === g && counts.get(g) === 2) {
      starts.push(i);
      i++;
    }
  }
  return starts;
}

const groupsOf = (items: readonly SupersetItem[]): Groups => items.map((i) => i.supersetGroup ?? null);

/** "A1"/"A2", "B1"/"B2", … for each valid pair in order; null for an exercise outside a pair. */
export function supersetLabels(items: readonly SupersetItem[]): Array<string | null> {
  const labels: Array<string | null> = items.map(() => null);
  pairStarts(groupsOf(items)).forEach((start, n) => {
    const letter = LETTERS[n] ?? `${n + 1}.`;
    labels[start] = `${letter}1`;
    labels[start + 1] = `${letter}2`;
  });
  return labels;
}

/** "first" / "second" of a valid pair, otherwise null. */
export function supersetRole(items: readonly SupersetItem[], index: number): "first" | "second" | null {
  for (const start of pairStarts(groupsOf(items))) {
    if (start === index) return "first";
    if (start + 1 === index) return "second";
  }
  return null;
}

/** The rest timer starts after a set, except after a set of the first exercise of a pair. */
export const startsRestAfterSet = (items: readonly SupersetItem[], index: number): boolean =>
  supersetRole(items, index) !== "first";

/** An exercise can be linked with the next one when both exist and neither is in a pair. */
export const canLinkWithNext = (items: readonly SupersetItem[], index: number): boolean =>
  index >= 0 && index + 1 < items.length && supersetRole(items, index) === null && supersetRole(items, index + 1) === null;

/** Groups after linking `index` with the next exercise under `group` (a new id from the caller). */
export function linkWithNext(groups: Groups, index: number, group: string): Array<string | null> {
  const next = groups.map((g) => g ?? null);
  if (index < 0 || index + 1 >= next.length) return next;
  next[index] = group;
  next[index + 1] = group;
  return normalizeSupersets(next);
}

/** Groups after unlinking the pair that `index` belongs to (both exercises lose the group). */
export function unlinkSuperset(groups: Groups, index: number): Array<string | null> {
  const g = groups[index];
  return groups.map((x) => (x && x === g ? null : (x ?? null)));
}

/** Keeps only valid pairs (two neighbours, nobody else with the group); every other group becomes null. */
export function normalizeSupersets(groups: Groups): Array<string | null> {
  const out: Array<string | null> = groups.map(() => null);
  for (const start of pairStarts(groups)) {
    out[start] = groups[start] ?? null;
    out[start + 1] = groups[start + 1] ?? null;
  }
  return out;
}

interface PlanItemLike {
  exerciseId: string;
  orderInPlan: number;
  alternativeExerciseIds?: readonly string[] | null;
  supersetGroup?: string | null;
}

/** Group a workout exercise added from the plan takes: its plan item's (or an alternative's), when in a valid pair. */
export function planSupersetGroup(planItems: readonly PlanItemLike[] | null | undefined, exerciseId: string): string | null {
  if (!planItems) return null;
  const sorted = [...planItems].sort((a, b) => a.orderInPlan - b.orderInPlan);
  const index = sorted.findIndex((i) => i.exerciseId === exerciseId || (i.alternativeExerciseIds ?? []).includes(exerciseId));
  if (index < 0 || supersetRole(sorted, index) === null) return null;
  return sorted[index]!.supersetGroup ?? null;
}
