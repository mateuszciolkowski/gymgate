import type { Exercise, PlanAudience, WorkoutPlan } from "@/types";
import { linkWithPartner, moveSupersetBlock, normalizeSupersets, supersetCandidates, unlinkSuperset } from "@/utils/superset";

export const MAX_PLAN_EXERCISES = 50;
export const MAX_PLAN_ALTERNATIVES = 2;

export interface PlanExerciseItem {
  exerciseId: string;
  name: string;
  muscleGroups: string[];
  /** Exercises that may replace this one in a workout (#295), max 2; may hold ids of deleted exercises. */
  alternativeExerciseIds?: string[];
  /** Superset (#341): the two neighbours of a pair share a group id; null or missing = none. */
  supersetGroup?: string | null;
}

/** Unsaved state of the plan form — kept above the form so it survives leaving the screen. */
export interface PlanDraft {
  /** Plan with days (ADR 065): the plan this one is a day of, "" = a one-day plan; then `name` is the day's name. */
  programName?: string;
  name: string;
  shortName: string;
  isPublic: boolean;
  isGlobal: boolean;
  /** "Dla kogo" of the plan (ADR 060); a plan without one reads as UNISEX. */
  audience: PlanAudience;
  items: PlanExerciseItem[];
}

export const EMPTY_PLAN_DRAFT: PlanDraft = {
  programName: "",
  name: "",
  shortName: "",
  isPublic: false,
  isGlobal: false,
  audience: "UNISEX",
  items: [],
};

export function draftFromPlan(plan: WorkoutPlan | null | undefined): PlanDraft {
  if (!plan) return EMPTY_PLAN_DRAFT;
  const isDay = !!plan.programId && !!plan.dayName;
  return {
    programName: isDay ? (plan.programName ?? "") : "",
    name: isDay ? plan.dayName! : plan.name,
    shortName: plan.shortName ?? "",
    // No "public" switch any more (#403): saving an own plan makes it private; a global plan is public by isGlobal.
    isPublic: false,
    isGlobal: plan.creatorUserId === null,
    audience: plan.audience ?? "UNISEX",
    items: plan.items
      .slice()
      .sort((a, b) => a.orderInPlan - b.orderInPlan)
      .map((item) => ({
        exerciseId: item.exerciseId,
        name: item.exercise.name,
        muscleGroups: item.exercise.muscleGroups,
        alternativeExerciseIds: item.alternativeExerciseIds ?? [],
        supersetGroup: item.supersetGroup ?? null,
      })),
  };
}

/** Adds an alternative to a plan exercise; ignores the exercise itself, duplicates and more than 2 (#295). */
export function addAlternative(items: PlanExerciseItem[], exerciseId: string, alternativeId: string): PlanExerciseItem[] {
  return items.map((i) => {
    const alts = i.alternativeExerciseIds ?? [];
    if (i.exerciseId !== exerciseId || alternativeId === exerciseId || alts.includes(alternativeId) || alts.length >= MAX_PLAN_ALTERNATIVES) return i;
    return { ...i, alternativeExerciseIds: [...alts, alternativeId] };
  });
}

export function removeAlternative(items: PlanExerciseItem[], exerciseId: string, alternativeId: string): PlanExerciseItem[] {
  return items.map((i) =>
    i.exerciseId === exerciseId ? { ...i, alternativeExerciseIds: (i.alternativeExerciseIds ?? []).filter((id) => id !== alternativeId) } : i,
  );
}

/** The `alternatives` map of the plan save payload: every plan exercise, ids of unknown (deleted) exercises dropped. */
export function alternativesPayload(items: PlanExerciseItem[], isKnown: (exerciseId: string) => boolean): Record<string, string[]> {
  return Object.fromEntries(items.map((i) => [i.exerciseId, (i.alternativeExerciseIds ?? []).filter(isKnown)]));
}

/** The `supersetGroups` map of the plan save payload: only exercises in a valid pair, after a reorder that split one dropped it (#341). */
export function supersetGroupsPayload(items: PlanExerciseItem[]): Record<string, string> {
  const groups = normalizeSupersets(items.map((i) => i.supersetGroup ?? null));
  return Object.fromEntries(items.flatMap((i, n) => (groups[n] ? [[i.exerciseId, groups[n]]] : [])));
}

/** The fields of the plan save, without those of a day; "Dla kogo" is ADR 060. */
export function planPayload(draft: Omit<PlanDraft, "name" | "programName">, name: string, isAdmin: boolean, isKnown: (exerciseId: string) => boolean) {
  return {
    name: name.trim(),
    shortName: draft.shortName.trim() || null,
    exerciseIds: draft.items.map((i) => i.exerciseId),
    alternatives: alternativesPayload(draft.items, isKnown),
    supersetGroups: supersetGroupsPayload(draft.items),
    isPublic: draft.isGlobal ? true : draft.isPublic,
    isGlobal: isAdmin ? draft.isGlobal : undefined,
    audience: draft.audience,
  };
}

/** What the form edits, for the unsaved-changes check: order and alternatives of the exercises count. */
export function formValues(d: Pick<PlanDraft, "programName" | "name" | "shortName" | "isPublic" | "isGlobal" | "audience" | "items">) {
  return {
    programName: d.programName?.trim() ?? "",
    name: d.name,
    shortName: d.shortName,
    isPublic: d.isPublic,
    isGlobal: d.isGlobal,
    audience: d.audience,
    items: d.items.map((i) => ({ id: i.exerciseId, alternatives: i.alternativeExerciseIds ?? [] })),
    supersets: supersetGroupsPayload(d.items),
  };
}

/** Drops the pairs a reorder or a removal split: only neighbours stay paired (#341). */
export function normalizePlanItems(items: PlanExerciseItem[]): PlanExerciseItem[] {
  const groups = normalizeSupersets(items.map((i) => i.supersetGroup ?? null));
  if (items.every((i, n) => (i.supersetGroup ?? null) === groups[n])) return items;
  return items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));
}

/** Indexes of the exercises `index` can be paired with: every other one outside a pair (ADR 051). */
export const planLinkChoices = (items: PlanExerciseItem[], index: number): number[] => supersetCandidates(items, index);

/** Pairs the exercise at `index` with the one at `partner` under `group`; the partner moves right after it (ADR 051). */
export function linkPlanItemWith(items: PlanExerciseItem[], index: number, partner: number, group: string): PlanExerciseItem[] {
  const res = linkWithPartner(items.map((i) => i.supersetGroup ?? null), index, partner, group);
  return res.order.map((from, n) => ({ ...items[from]!, supersetGroup: res.groups[n] ?? null }));
}

/** Drags the row `from` onto the row `to`; a pair moves as one block (ADR 051). */
export function movePlanItem(items: PlanExerciseItem[], from: number, to: number): PlanExerciseItem[] {
  const order = moveSupersetBlock(items.map((i) => i.supersetGroup ?? null), from, to);
  return normalizePlanItems(order.map((n) => items[n]!));
}

/** Unlinks the pair the exercise at `index` belongs to (#341). */
export function unlinkPlanItem(items: PlanExerciseItem[], index: number): PlanExerciseItem[] {
  const groups = unlinkSuperset(items.map((i) => i.supersetGroup ?? null), index);
  return items.map((i, n) => ({ ...i, supersetGroup: groups[n] ?? null }));
}

/** A row held by its handle and dropped over another one. */
export function dropPlanItem(items: PlanExerciseItem[], held: string, over: string): PlanExerciseItem[] {
  const [from, to] = [held, over].map((id) => items.findIndex((i) => i.exerciseId === id)) as [number, number];
  return from < 0 || to < 0 || from === to ? items : movePlanItem(items, from, to);
}

/** Where an exercise dropped on the upper or lower half of a row goes: never between two of a pair (D-232). */
export function dropIndex(items: PlanExerciseItem[], over: string, after: boolean): number {
  const at = items.findIndex((i) => i.exerciseId === over);
  if (at < 0) return items.length;
  const group = items[at]!.supersetGroup;
  if (!group) return at + (after ? 1 : 0);
  const pair = items.flatMap((i, n) => (i.supersetGroup === group ? [n] : []));
  return after ? pair.at(-1)! + 1 : pair[0]!;
}

/** Appends an exercise, or puts it at `at`; ignores duplicates (backend has a unique [planId, exerciseId]) and the 50-item cap. */
export function appendExercise(
  draft: PlanDraft,
  exercise: Pick<Exercise, "id" | "name" | "muscleGroups">,
  at = draft.items.length,
): PlanDraft {
  if (draft.items.length >= MAX_PLAN_EXERCISES) return draft;
  if (draft.items.some((i) => i.exerciseId === exercise.id)) return draft;
  return {
    ...draft,
    items: [
      ...draft.items.slice(0, at),
      { exerciseId: exercise.id, name: exercise.name, muscleGroups: exercise.muscleGroups },
      ...draft.items.slice(at),
    ],
  };
}

/** The plan form's five checks in order (same rule and Polish texts as the app's `planDraftError`). Null = OK. `creatorOf` gives an exercise's creator (null = built-in). */
export function planDraftError(
  draft: Pick<PlanDraft, "name" | "isPublic" | "isGlobal" | "items">,
  creatorOf: (exerciseId: string) => string | null | undefined,
): string | null {
  const name = draft.name.trim();
  if (name.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (name.length > 100) return "Nazwa planu może mieć maksymalnie 100 znaków";
  if (draft.items.length === 0) return "Dodaj co najmniej 1 ćwiczenie";
  if (draft.items.length > MAX_PLAN_EXERCISES) return `Plan może zawierać maksymalnie ${MAX_PLAN_EXERCISES} ćwiczeń`;
  const privateOne = (draft.isPublic || draft.isGlobal) && draft.items.some((i) => {
    const creator = creatorOf(i.exerciseId);
    return creator !== null && creator !== undefined && creator !== "1";
  });
  return privateOne ? "Plan publiczny lub globalny nie może zawierać prywatnych ćwiczeń" : null;
}
