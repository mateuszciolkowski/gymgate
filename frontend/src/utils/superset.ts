// Identical in the app (mobile/src/domain/superset.ts); fixture shared/parity/superset.json.
// Supersets (#341, ADR 043): two exercises share a `supersetGroup` value and are shown together in one frame as
// A1/A2 (B1/B2 for the next pair). Sets are saved as before; only the rest timer waits for the second exercise.
// A pair is any two items with the same group (nobody else has it). In a workout the second one is shown right after
// the first wherever it was added; in the plan editor a pair is two neighbours (a reorder that splits it drops it).

export interface SupersetItem {
  supersetGroup?: string | null;
}

type Groups = ReadonlyArray<string | null | undefined>;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const groupsOf = (items: readonly SupersetItem[]): Groups => items.map((i) => i.supersetGroup ?? null);

/** Valid pairs as [first, second] indexes, ordered by the first: exactly two items with the same group. */
export function supersetPairs(groups: Groups): Array<[number, number]> {
  const members = new Map<string, number[]>();
  groups.forEach((g, i) => {
    if (g) members.set(g, [...(members.get(g) ?? []), i]);
  });
  return [...members.values()]
    .filter((m) => m.length === 2)
    .map((m) => [m[0]!, m[1]!] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

/** Display order of item indexes: the second of a pair moves right after the first; everything else stays. */
export function supersetDisplayOrder(items: readonly SupersetItem[]): number[] {
  const pairs = supersetPairs(groupsOf(items));
  const secondOf = new Map(pairs.map(([a, b]) => [a, b]));
  const seconds = new Set(pairs.map(([, b]) => b));
  const order: number[] = [];
  items.forEach((_, i) => {
    if (seconds.has(i)) return;
    order.push(i);
    const second = secondOf.get(i);
    if (second !== undefined) order.push(second);
  });
  return order;
}

/** "A1"/"A2", "B1"/"B2", … per item index (letters in display order); null for an exercise outside a pair. */
export function supersetLabels(items: readonly SupersetItem[]): Array<string | null> {
  const labels: Array<string | null> = items.map(() => null);
  supersetPairs(groupsOf(items)).forEach(([a, b], n) => {
    const letter = LETTERS[n] ?? `${n + 1}.`;
    labels[a] = `${letter}1`;
    labels[b] = `${letter}2`;
  });
  return labels;
}

/** "first" / "second" of a valid pair, otherwise null. */
export function supersetRole(items: readonly SupersetItem[], index: number): "first" | "second" | null {
  for (const [a, b] of supersetPairs(groupsOf(items))) {
    if (a === index) return "first";
    if (b === index) return "second";
  }
  return null;
}

/** Index of the other exercise of the pair, or null. */
export function supersetPartner(items: readonly SupersetItem[], index: number): number | null {
  for (const [a, b] of supersetPairs(groupsOf(items))) {
    if (a === index) return b;
    if (b === index) return a;
  }
  return null;
}

/** The rest timer starts after a set, except after a set of the first exercise of a pair. */
export const startsRestAfterSet = (items: readonly SupersetItem[], index: number): boolean =>
  supersetRole(items, index) !== "first";

/** Workout: items that `index` can be paired with (not itself, not already in a pair); empty when it is in one. */
export function supersetCandidates(items: readonly SupersetItem[], index: number): number[] {
  if (index < 0 || index >= items.length || supersetRole(items, index) !== null) return [];
  return items.map((_, i) => i).filter((i) => i !== index && supersetRole(items, i) === null);
}

/** Plan editor: an exercise can be linked with the next one when both exist and neither is in a pair. */
export const canLinkWithNext = (items: readonly SupersetItem[], index: number): boolean =>
  index >= 0 && index + 1 < items.length && supersetRole(items, index) === null && supersetRole(items, index + 1) === null;

/** Plan editor: groups after linking `index` with the next exercise under `group` (a new id from the caller). */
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

/** Plan editor: keeps only pairs of two neighbours (nobody else with the group); every other group becomes null. */
export function normalizeSupersets(groups: Groups): Array<string | null> {
  const out: Array<string | null> = groups.map(() => null);
  for (const [a, b] of supersetPairs(groups)) {
    if (b !== a + 1) continue;
    out[a] = groups[a] ?? null;
    out[b] = groups[b] ?? null;
  }
  return out;
}

/**
 * Plan editor (ADR 051): pairs `index` with any other unpaired exercise. The partner moves right after `index`, so the
 * pair is two neighbours. Returns the new order (old indexes) and the groups in that order; unchanged when not allowed.
 */
export function linkWithPartner(
  groups: Groups,
  index: number,
  partner: number,
  group: string,
): { order: number[]; groups: Array<string | null> } {
  const current = groups.map((g) => g ?? null);
  const identity = { order: current.map((_, i) => i), groups: current };
  const valid = (i: number) => i >= 0 && i < current.length;
  if (!valid(index) || !valid(partner) || index === partner) return identity;
  const paired = new Set(supersetPairs(groups).flat());
  if (paired.has(index) || paired.has(partner)) return identity;
  const order: number[] = [];
  current.forEach((_, i) => {
    if (i === partner) return;
    order.push(i);
    if (i === index) order.push(partner);
  });
  const next = order.map((i) => (i === index || i === partner ? group : current[i]!));
  return { order, groups: normalizeSupersets(next) };
}

/**
 * Plan editor: order (old indexes) after dragging the row `from` onto the row `to`. A pair is one block: dragging
 * either row moves both (order A1/A2 kept) and the block lands where a single row would (arrayMove over blocks).
 */
export function moveSupersetBlock(groups: Groups, from: number, to: number): number[] {
  const n = groups.length;
  const identity = groups.map((_, i) => i);
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return identity;
  const blocks: number[][] = [];
  const seconds = new Set(supersetPairs(groups).filter(([a, b]) => b === a + 1).map(([, b]) => b));
  groups.forEach((_, i) => {
    if (seconds.has(i)) blocks[blocks.length - 1]!.push(i);
    else blocks.push([i]);
  });
  const blockOf = (i: number) => blocks.findIndex((b) => b.includes(i));
  const a = blockOf(from);
  const b = blockOf(to);
  if (a === b) return identity;
  const moved = blocks.slice();
  moved.splice(b, 0, ...moved.splice(a, 1));
  return moved.flat();
}

interface PlanItemLike {
  exerciseId: string;
  orderInPlan: number;
  alternativeExerciseIds?: readonly string[] | null;
  supersetGroup?: string | null;
}

const matches = (item: PlanItemLike, exerciseId: string) =>
  item.exerciseId === exerciseId || (item.alternativeExerciseIds ?? []).includes(exerciseId);

/** Group a workout exercise added from the plan takes: its plan item's (or an alternative's), when in a valid pair. */
export function planSupersetGroup(planItems: readonly PlanItemLike[] | null | undefined, exerciseId: string): string | null {
  if (!planItems) return null;
  const sorted = [...planItems].sort((a, b) => a.orderInPlan - b.orderInPlan);
  const index = sorted.findIndex((i) => matches(i, exerciseId));
  if (index < 0 || supersetRole(sorted, index) === null) return null;
  return sorted[index]!.supersetGroup ?? null;
}

/**
 * What adding `exerciseId` to a workout of this plan adds (#341): the exercise with its plan group, and, when the plan
 * pairs it, the partner too (unless the partner or one of its alternatives is already in the workout). The partner
 * goes right after it. When its own plan slot is already filled (the exercise or an alternative is in the workout), it
 * is added as a single: a third member would break the pair.
 */
export function exercisesToAdd(
  planItems: readonly PlanItemLike[] | null | undefined,
  exerciseId: string,
  inWorkoutExerciseIds: Iterable<string>,
): Array<{ exerciseId: string; supersetGroup: string | null }> {
  const group = planSupersetGroup(planItems, exerciseId);
  if (!group || !planItems) return [{ exerciseId, supersetGroup: null }];
  const present = new Set(inWorkoutExerciseIds);
  const slot = planItems.find((i) => i.supersetGroup === group && matches(i, exerciseId));
  if (slot && [slot.exerciseId, ...(slot.alternativeExerciseIds ?? [])].some((id) => present.has(id))) {
    return [{ exerciseId, supersetGroup: null }];
  }
  const partner = planItems.find((i) => i.supersetGroup === group && !matches(i, exerciseId));
  const out = [{ exerciseId, supersetGroup: group }];
  if (partner && !present.has(partner.exerciseId) && !(partner.alternativeExerciseIds ?? []).some((id) => present.has(id))) {
    out.push({ exerciseId: partner.exerciseId, supersetGroup: group });
  }
  return out;
}

/** What adding several exercises adds (#341): each one with its pair partner, nothing twice; the app does it in `addExercisesWithPairs`. */
export function entriesForAll(
  planItems: readonly PlanItemLike[] | null | undefined,
  exerciseIds: readonly string[],
  inWorkoutExerciseIds: Iterable<string>,
): Array<{ exerciseId: string; supersetGroup: string | null }> {
  const present = new Set(inWorkoutExerciseIds);
  const out: Array<{ exerciseId: string; supersetGroup: string | null }> = [];
  for (const id of exerciseIds) {
    if (present.has(id)) continue;
    for (const entry of exercisesToAdd(planItems, id, present)) {
      present.add(entry.exerciseId);
      out.push(entry);
    }
  }
  return out;
}

/** A pair carried from the plan ("Zalecana superseria") rather than made in the workout: the plan has its group. */
export const isPlanSuperset = (planItems: readonly PlanItemLike[] | null | undefined, group: string | null | undefined): boolean =>
  !!group && !!planItems && planSupersetGroup(planItems, planItems.find((i) => i.supersetGroup === group)?.exerciseId ?? "") === group;
