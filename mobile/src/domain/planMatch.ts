import { groupPlanDays, type DayFields, type PlanGroup } from "./planDays";
import { familyName } from "./planFamilies";
import type { StarterWho } from "./starterPlans";

/** The plan survey on Start (ADR 100, 115, fixture `planMatch.json`). A skipped question leaves its answer out. */
export interface PlanAnswers {
  who?: StarterWho;
  level?: "new" | "experienced";
  goal?: "muscle" | "strength" | "fit";
  days?: "2" | "3" | "4" | "5" | "6";
  time?: "45" | "60" | "90";
  gear?: "free" | "machines";
  /** Up to `MAX_PARTS`. */
  parts?: FocusPart[];
}

export const FOCUS_PARTS = ["CHEST", "BACK", "SHOULDERS", "ARMS", "ABS", "GLUTES", "LEGS", "CALVES"] as const;
export type FocusPart = (typeof FOCUS_PARTS)[number];
/** More at once is no focus any more. */
export const MAX_PARTS = 3;

export type PlanQuestion = keyof PlanAnswers;

export const PLAN_QUESTIONS: Record<PlanQuestion, { title: string; hint?: string; options: readonly { value: string; label: string }[] }> = {
  who: {
    title: "Plan damski czy męski?",
    options: [
      { value: "women", label: "Damski" },
      { value: "men", label: "Męski" },
    ],
  },
  level: {
    title: "Jak długo trenujesz?",
    options: [
      { value: "new", label: "Dopiero zaczynam" },
      { value: "experienced", label: "Mam już doświadczenie" },
    ],
  },
  goal: {
    title: "Na czym najbardziej Ci zależy?",
    options: [
      { value: "muscle", label: "Większe mięśnie" },
      { value: "strength", label: "Siła" },
      { value: "fit", label: "Ogólna sprawność" },
    ],
  },
  days: {
    title: "Ile dni w tygodniu chcesz trenować?",
    options: ["2", "3", "4", "5", "6"].map((n) => ({ value: n, label: `${n} dni` })),
  },
  time: {
    title: "Ile masz czasu na jeden trening?",
    options: [
      { value: "45", label: "Do 45 minut" },
      { value: "60", label: "Około godziny" },
      { value: "90", label: "Ponad godzinę" },
    ],
  },
  gear: {
    title: "Na czym wolisz ćwiczyć?",
    options: [
      { value: "free", label: "Sztangi i hantle też" },
      { value: "machines", label: "Głównie maszyny" },
    ],
  },
  parts: {
    title: "Które partie chcesz rozwijać najbardziej?",
    hint: "Wybierz do trzech. Dodamy na nie ćwiczenia, a reszta ciała też zostanie w planie.",
    options: [
      { value: "CHEST", label: "Klatka" },
      { value: "BACK", label: "Plecy" },
      { value: "SHOULDERS", label: "Barki" },
      { value: "ARMS", label: "Ramiona" },
      { value: "ABS", label: "Brzuch" },
      { value: "GLUTES", label: "Pośladki" },
      { value: "LEGS", label: "Uda" },
      { value: "CALVES", label: "Łydki" },
    ],
  },
};

/** The questions, in order. Everyone gets all of them. */
export const PLAN_QUESTION_ORDER = ["who", "level", "goal", "days", "time", "gear", "parts"] as const satisfies readonly PlanQuestion[];

/** A tap on a body part: adds or removes it; a fourth one does nothing. */
export function togglePart(parts: readonly FocusPart[] = [], part: FocusPart): FocusPart[] {
  if (parts.includes(part)) return parts.filter((p) => p !== part);
  return parts.length < MAX_PARTS ? [...parts, part] : [...parts];
}

type PlanKind = "fbw" | "split" | "ppl" | "glutes";

const PLAN_NAMES: Record<PlanKind, string> = { fbw: "FBW", split: "Góra/dół", ppl: "Push-pull-legs", glutes: "Dół" };

/** Days a week of each plan's variants (ADR 113, 115); the first is the base plan, whose name has no number. */
const VARIANTS: Record<PlanKind, readonly number[]> = { fbw: [3, 2, 4], split: [4, 2, 3, 5], ppl: [3, 4, 5, 6], glutes: [3, 2, 4, 5] };

/** The variant for `days`, else the one with the most days below it. */
function planName(kind: PlanKind, who: StarterWho | undefined, days: number): string {
  const n = Math.max(...VARIANTS[kind].filter((v) => v <= days));
  const variant = n === VARIANTS[kind][0] ? "" : ` ${n} dni`;
  return `${PLAN_NAMES[kind]} ${who === "women" ? "Kobieta" : "Mężczyzna"}${variant}`;
}

/**
 * The two kinds of plan that fit, best first. The days decide first: with up to three, each muscle comes back often enough only
 * in whole-body or upper/lower workouts; push-pull-legs needs five.
 */
function kinds({ who, level = "new", goal, parts = [] }: PlanAnswers, days: number): [PlanKind, PlanKind] {
  const usual = ((): [PlanKind, PlanKind] => {
    if (days <= 3) return ["fbw", "split"];
    if (level === "new" || goal === "fit") return ["split", "fbw"];
    if (days === 4) return ["split", goal === "muscle" ? "ppl" : "fbw"];
    return goal === "strength" && days === 5 ? ["split", "ppl"] : ["ppl", "split"];
  })();
  return who === "women" && parts.includes("GLUTES") ? ["glutes", usual[0]] : usual;
}

/** Names of the two built-in plans that fit, best first, in the variant for the chosen days. */
export function matchPlans(answers: PlanAnswers): string[] {
  const days = Number(answers.days ?? "3");
  return kinds(answers, days).map((kind) => planName(kind, answers.who, days));
}

/**
 * The matching built-in plans that are on the device, best first, each with its days in order. A variant the device does
 * not have yet is replaced by its base plan.
 */
export function offeredPlans<P extends DayFields & { creatorUserId: string | null }>(plans: readonly P[], answers: PlanAnswers): PlanGroup<P>[] {
  const groups = groupPlanDays(plans.filter((p) => p.creatorUserId === null)).filter((g) => g.programId);
  const byName = (name: string) => groups.find((g) => g.name === name);
  return matchPlans(answers).flatMap((name) => byName(name) ?? byName(familyName(name)) ?? []);
}

const WHY: Record<PlanKind, string> = {
  fbw: "Na każdym treningu ćwiczysz całe ciało. Prosty plan, w którym opuszczony dzień mało zmienia.",
  split: "Raz góra, raz dół ciała. Każdą część ćwiczysz dwa razy w tygodniu.",
  ppl: "Osobno pchanie, ciągnięcie i nogi, każde raz w tygodniu. Przy 5 lub 6 dniach mięśnie ćwiczysz częściej.",
  glutes: "Całe ciało, a na każdym treningu dodatkowo pośladki.",
};
/** Where another number of days changes what the plan is. */
const VARIANT_WHY: Partial<Record<PlanKind, Record<number, string>>> = {
  fbw: { 4: "Na każdym treningu ćwiczysz całe ciało, za każdym razem innymi ćwiczeniami." },
  split: {
    2: "Jeden dzień na górę ciała, drugi na dół. Każdą część ćwiczysz raz w tygodniu.",
    3: "Góra, dół i jeden trening całego ciała. Każdą część ćwiczysz dwa razy w tygodniu.",
    5: "Góra i dół po dwa razy, a piątego dnia całe ciało.",
  },
  ppl: {
    4: "Osobno pchanie, ciągnięcie i nogi, a czwarty dzień wraca do tego, co najbardziej się liczy.",
    5: "Osobno pchanie, ciągnięcie i nogi, a potem jeszcze raz góra i dół. Każdą część ćwiczysz dwa razy w tygodniu.",
    6: "Osobno pchanie, ciągnięcie i nogi, każde dwa razy w tygodniu. Za drugim razem z innymi ćwiczeniami.",
  },
};

/** There are ready plans the survey can propose. */
export const canMatchPlan = (plans: readonly { creatorUserId: string | null; programName?: string | null }[]): boolean =>
  plans.some((p) => p.creatorUserId === null && !!p.programName && !!aboutPlan(p.programName));

/** How often and why, for a built-in plan's name. */
export function aboutPlan(name: string): { week: string; why: string } | null {
  const kind = (Object.keys(PLAN_NAMES) as PlanKind[]).find((k) => name.startsWith(PLAN_NAMES[k]));
  if (!kind) return null;
  const days = VARIANTS[kind].find((n) => name.endsWith(` ${n} dni`)) ?? VARIANTS[kind][0]!;
  return { week: `${days} dni w tygodniu`, why: VARIANT_WHY[kind]?.[days] ?? WHY[kind] };
}

/** "Pomiń" on the survey (#578, ADR 112): Start proposes no plan any more. Kept on the device, separately for each account. */
export const planMatchSkipKey = (userId: string): string => `planMatchSkipped:${userId}`;
