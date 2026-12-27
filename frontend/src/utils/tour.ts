/** The guide for a new user (ADR 100, fixture `tour.json`): it lights up the button to press next, first the tabs one by one. */
export const TAB_STEPS = ["plans", "exercises", "history", "home"] as const;
const DO_STEPS = ["plan", "start", "train", "ready", "day", "use", "create", "newday", "pick", "save", "another", "add", "set", "finish"] as const;
const ALL_STEPS = [...TAB_STEPS, ...DO_STEPS] as const;

export type TabStepId = (typeof TAB_STEPS)[number];
export type TourStepId = (typeof ALL_STEPS)[number];
/** The tutorials of "Samouczek" in Ustawienia, each run on its own, also by someone who has finished workouts. */
export const TOUR_TOPICS = [
  { id: "app", label: "Poznaj aplikację", desc: "Co gdzie znajdziesz" },
  { id: "plans", label: "Plany", desc: "Gotowy plan albo własny" },
  { id: "workout", label: "Pierwszy trening", desc: "Od startu do zapisanej serii" },
] as const;
export type TourTopic = (typeof TOUR_TOPICS)[number]["id"];
const TOPIC_STEPS: Record<TourTopic, readonly TourStepId[]> = {
  app: [...TAB_STEPS, "train"],
  plans: ["plans", "ready", "day", "use", "create", "home"],
  workout: ["train", "add", "set", "finish"],
};

type TopicMark = `topic-${TourTopic}`;
/** What the device remembers: the steps shown and the tutorial that was chosen. */
export type TourMark = TourStepId | TopicMark;
const TOPIC_MARKS = TOUR_TOPICS.map((t): TopicMark => `topic-${t.id}`);
const topicOf = (seen: readonly TourMark[]): TourTopic | null => TOUR_TOPICS.find((t) => seen.includes(`topic-${t.id}`))?.id ?? null;
/** A chosen tutorial starts from its first step. */
export const tourRun = (topic: TourTopic): TourMark[] => [`topic-${topic}`];

/** The tab each of the first steps opens. */
export const STEP_TAB = { plans: "plans", exercises: "exercises", history: "trainings", home: "home" } as const satisfies Record<TabStepId, string>;

export const stepOfTab = (tab: string): TabStepId | undefined => TAB_STEPS.find((id) => STEP_TAB[id] === tab);

export const isTabStep = (id: TourStepId): id is TabStepId => (TAB_STEPS as readonly string[]).includes(id);
/** Nothing follows, so there is nothing left to skip. */
export function isLastStep(id: TourStepId, seen: readonly TourMark[]): boolean {
  const topic = topicOf(seen);
  return id === (topic ? TOPIC_STEPS[topic].at(-1) : "finish");
}
/** "2 z 4" in the bubble; null where the steps come one by one with the workout. */
export function tourCount(id: TourStepId, seen: readonly TourMark[]): string | null {
  const topic = topicOf(seen);
  const steps: readonly TourStepId[] = topic === "workout" ? [] : topic ? TOPIC_STEPS[topic] : TAB_STEPS;
  return steps.includes(id) ? `${steps.indexOf(id) + 1} z ${steps.length}` : null;
}

export const TOUR_TEXT: Record<TourStepId, { title: string; text: string }> = {
  plans: { title: "Dotknij „Plany”", text: "Gotowe plany i Twoje własne." },
  exercises: { title: "Dotknij „Ćwiczenia”", text: "Zobacz, jak je wykonać." },
  history: { title: "Dotknij „Historia”", text: "Twoje treningi i postępy." },
  home: { title: "Wróć na „Start”", text: "Stąd zaczynasz trening." },
  plan: { title: "Dotknij „Dobierz plan”", text: "Kilka pytań i gotowe." },
  start: { title: "Zacznij trening", text: "Dotknij, gdy jesteś na siłowni." },
  train: { title: "Dotknij „Trenuj”", text: "Tak zaczniesz każdy trening." },
  ready: { title: "Dotknij „Gotowe”", text: "Tu są plany do wyboru." },
  day: { title: "Dotknij treningu", text: "Zobaczysz jego ćwiczenia." },
  use: { title: "Podoba Ci się?", text: "Dotknij, a plan trafi do Twoich." },
  create: { title: "Albo „Nowy plan”", text: "Tu ułożysz własny, dzień po dniu." },
  newday: { title: "Dodaj dzień", text: "Plan składa się z dni treningowych." },
  pick: { title: "Dodaj ćwiczenia", text: "Wybierz je z listy." },
  save: { title: "Zapisz", text: "Dotknij, gdy masz już wszystkie ćwiczenia." },
  another: { title: "Dodaj kolejny dzień", text: "Albo wróć strzałką do planów." },
  add: { title: "Dodaj ćwiczenia", text: "Od nich zaczyna się trening." },
  set: { title: "Zapisz serię", text: "Dotknij i wpisz ciężar oraz powtórzenia." },
  finish: { title: "Seria zapisana", text: "Po ostatniej zakończ trening tutaj." },
};

export interface TourContext {
  /** "plan" = the days of an own plan, "day" = the exercises of one. */
  place: "home" | "plans" | "tab" | "plan" | "day" | "workout" | "other";
  /** Has finished a workout before, so knows the app. */
  finished: boolean;
  hasPlan: boolean;
  /** Has any workout. */
  started: boolean;
  /** A workout is in progress. */
  active: boolean;
  /** In the open workout. */
  exercises: number;
  sets: number;
}

/** Making an own plan: each screen says what to press on it. On a computer the days and the exercises are one screen, so "another" follows there too. */
function editStep(place: "plan" | "day", seen: readonly TourMark[]): TourStepId | null {
  const steps: readonly TourStepId[] = place === "day" ? ["pick", "save", "another"] : seen.includes("save") ? ["another"] : ["newday"];
  return steps.find((id) => !seen.includes(id)) ?? null;
}

/** The step to show now; null = nothing. */
export function tourStep({ place, finished, hasPlan, started, active, exercises, sets }: TourContext, seen: readonly TourMark[]): TourStepId | null {
  const onTab = place === "home" || place === "plans" || place === "tab";
  const inWorkout = exercises === 0 ? "add" : sets === 0 ? "set" : "finish";
  const topic = topicOf(seen);
  if (topic) {
    if (place === "workout") return topic === "workout" && !seen.includes(inWorkout) ? inWorkout : null;
    if (place === "plan" || place === "day") return topic === "plans" ? editStep(place, seen) : null;
    const id = TOPIC_STEPS[topic].find((s) => !seen.includes(s));
    if (!id) return null;
    if (isTabStep(id)) return onTab ? id : null;
    // During a workout the middle button leads back to it.
    if (id === "train") return place === "home" && !active ? id : null;
    return place === "plans" ? id : null;
  }
  if (finished) return null;
  // Skipped, or already past the last step.
  if (place === "plan" || place === "day") return seen.includes("finish") ? null : editStep(place, seen);
  if (onTab) {
    const stop = TAB_STEPS.find((id) => !seen.includes(id));
    // It begins on Start.
    if (stop && (stop !== TAB_STEPS[0] || place === "home")) return stop;
  }
  let id: TourStepId | null = null;
  if (place === "home" && !started) id = hasPlan ? "start" : "plan";
  if (place === "workout") id = inWorkout;
  return id && !seen.includes(id) ? id : null;
}

/** "Pomiń samouczek": nothing more is shown. */
export const TOUR_SKIPPED: readonly TourMark[] = ALL_STEPS;

/** What was shown lives on the device, separately for each account. */
export const tourStorageKey = (userId: string): string => `gymgate-tour-${userId}`;

export function parseTourSeen(raw: string | null): TourMark[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? ([...ALL_STEPS, ...TOPIC_MARKS] as const).filter((id) => value.includes(id)) : [];
  } catch {
    return [];
  }
}

interface Box {
  top: number;
  height: number;
}

/** Where the bubble goes: under the button, else above it, else at the bottom of the screen over a tall target. */
export function bubbleTop(target: Box, bubble: number, screen: { top: number; bottom: number }, gap = 14): number {
  const under = target.top + target.height + gap;
  if (under + bubble <= screen.bottom) return under;
  const above = target.top - gap - bubble;
  return above >= screen.top ? above : screen.bottom - bubble;
}
