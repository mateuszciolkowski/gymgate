/** "Pierwsze kroki" (ADR 100, fixture `firstSteps.json`): four steps that tick themselves as the user really does them. */
export const FIRST_STEPS = ["plan", "start", "set", "finish"] as const;
export type FirstStepId = (typeof FIRST_STEPS)[number];

export interface FirstStep {
  id: FirstStepId;
  state: "done" | "skipped" | "current" | "todo";
}

export const FIRST_STEP_TEXT: Record<FirstStepId, { title: string; hint: string }> = {
  plan: { title: "Wybierz plan", hint: "Odpowiedz na kilka pytań wyżej, a dobierzemy plan." },
  start: { title: "Zacznij trening", hint: "Wybierz „Rozpocznij trening” przy dzisiejszym dniu." },
  set: { title: "Zapisz pierwszą serię", hint: "Otwórz trening, podaj ciężar i powtórzenia, a potem „Zapisz serię”." },
  finish: { title: "Zakończ trening", hint: "Gdy skończysz ćwiczyć, wybierz „Zakończ trening”." },
};

interface WorkoutLike {
  status: string;
  items: readonly { sets: readonly unknown[] }[];
}

/** The steps with their states; null = no card: the user has finished a workout before, or no step is left. */
export function firstSteps(hasPlan: boolean, workouts: readonly WorkoutLike[], skipped: readonly FirstStepId[]): FirstStep[] | null {
  if (workouts.some((w) => w.status === "COMPLETED")) return null;
  const done: Record<FirstStepId, boolean> = {
    plan: hasPlan || workouts.length > 0,
    start: workouts.length > 0,
    set: workouts.some((w) => w.items.some((i) => i.sets.length > 0)),
    finish: false,
  };
  const current = FIRST_STEPS.find((id) => !done[id] && !skipped.includes(id));
  if (!current) return null;
  return FIRST_STEPS.map((id) => ({ id, state: done[id] ? "done" : skipped.includes(id) ? "skipped" : id === current ? "current" : "todo" }));
}

/** The hint on the workout screen itself; null when the current step is not done there. */
export function workoutStepHint(steps: readonly FirstStep[] | null, hasExercises: boolean): { id: FirstStepId; text: string } | null {
  const id = steps?.find((s) => s.state === "current")?.id;
  if (id === "set") return { id, text: hasExercises ? "Wybierz „Wpisz sam”, podaj ciężar i powtórzenia, a potem „Zapisz serię”." : "Dodaj ćwiczenia, a potem zapisz pierwszą serię." };
  // After a skipped "set" step no set is saved, so there is nothing to say.
  if (id === "finish" && steps?.some((s) => s.id === "set" && s.state === "done")) return { id, text: "Seria zapisana. Dodawaj kolejne, a na koniec wybierz „Zakończ trening”." };
  return null;
}

/** Skipped steps live on the device, separately for each account. */
export const firstStepsStorageKey = (userId: string): string => `gymgate-first-steps-skipped-${userId}`;

export function parseSkippedSteps(raw: string | null): FirstStepId[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? FIRST_STEPS.filter((id) => value.includes(id)) : [];
  } catch {
    return [];
  }
}
