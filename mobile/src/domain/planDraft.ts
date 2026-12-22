import type { Exercise, PlanAudience, WorkoutPlan } from "./types";

export const MAX_PLAN_EXERCISES = 50;

export interface PlanExerciseItem {
  exerciseId: string;
  name: string;
  muscleGroups: string[];
  /** Up to 2 exercises to do instead (#295); kept by the plan form (features/plans/draftStore), not by these helpers. */
  alternatives?: Array<{ id: string; name: string }>;
  /** Superset pair id (#341); two neighbouring exercises with the same value are a pair. Normalized when the plan is saved. */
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
        supersetGroup: item.supersetGroup ?? null,
      })),
  };
}

/** Appends an exercise; ignores duplicates (backend has a unique [planId, exerciseId]) and the 50-item cap. */
export function appendExercise<D extends { items: PlanExerciseItem[] }>(
  draft: D,
  exercise: Pick<Exercise, "id" | "name" | "muscleGroups">,
): D {
  if (draft.items.length >= MAX_PLAN_EXERCISES) return draft;
  if (draft.items.some((i) => i.exerciseId === exercise.id)) return draft;
  return {
    ...draft,
    items: [
      ...draft.items,
      { exerciseId: exercise.id, name: exercise.name, muscleGroups: exercise.muscleGroups },
    ],
  };
}

/** The plan form's five checks in order (same rule and Polish texts as the PWA's `planDraftError`). Null = OK. `creatorOf` gives an exercise's creator (null = built-in). */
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
