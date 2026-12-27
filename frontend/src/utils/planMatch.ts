import { groupPlanDays, type DayFields, type PlanGroup } from "./planDays";
import { familyName } from "./planFamilies";
import type { StarterWho } from "./starterPlans";

/** The plan survey on Start (ADR 100, fixture `planMatch.json`). A skipped question leaves its answer out. */
export interface PlanAnswers {
  who?: StarterWho;
  level?: "new" | "experienced";
  days?: "2" | "3" | "4" | "5-6";
  focus?: "all" | "glutes" | "muscle" | "strength";
}

export type PlanQuestion = keyof PlanAnswers;

export const PLAN_QUESTIONS: Record<PlanQuestion, { title: string; options: readonly { value: string; label: string; /** Asked only for this version of the plan. */ who?: StarterWho }[] }> = {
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
  days: {
    title: "Ile dni w tygodniu chcesz trenować?",
    options: [
      { value: "2", label: "2 dni" },
      { value: "3", label: "3 dni" },
      { value: "4", label: "4 dni" },
      { value: "5-6", label: "5–6 dni" },
    ],
  },
  focus: {
    title: "Na czym najbardziej Ci zależy?",
    options: [
      { value: "all", label: "Całe ciało po równo" },
      { value: "glutes", label: "Pośladki", who: "women" },
      { value: "muscle", label: "Większe mięśnie", who: "men" },
      { value: "strength", label: "Siła", who: "men" },
    ],
  },
};

/** The questions, in order. Everyone gets all of them. */
export const PLAN_QUESTION_ORDER = ["who", "level", "days", "focus"] as const satisfies readonly PlanQuestion[];

/** The answers to pick from; the focus depends on the plan's version. */
export const planOptions = (question: PlanQuestion, { who }: PlanAnswers) => PLAN_QUESTIONS[question].options.filter((o) => !o.who || o.who === who);

type PlanKind = "fbw" | "split" | "ppl" | "glutes";

const PLAN_NAMES: Record<PlanKind, string> = { fbw: "FBW", split: "Góra/dół", ppl: "Push-pull-legs", glutes: "Pośladki i całe ciało" };

/** Days a week of each plan's variants (ADR 113); the first is the base plan, whose name has no number. */
const VARIANTS: Record<PlanKind, readonly number[]> = { fbw: [3, 2], split: [4, 2, 3], ppl: [3, 6], glutes: [3, 2, 4] };

function planName(kind: PlanKind, who: StarterWho | undefined, days: number): string {
  const variant = VARIANTS[kind].slice(1).includes(days) ? ` ${days} dni` : "";
  return `${PLAN_NAMES[kind]} ${who === "women" ? "Kobieta" : "Mężczyzna"}${variant}`;
}

/** Names of the two built-in plans that fit, best first, in the variant for the chosen days. The days decide first. */
export function matchPlans({ who, level = "new", days = "3", focus = "all" }: PlanAnswers): string[] {
  const perWeek = days === "5-6" ? 6 : Number(days);
  const pick = (first: PlanKind, second: PlanKind) => [planName(first, who, perWeek), planName(second, who, perWeek)];
  const few = perWeek <= 3;
  if (who === "women") {
    if (focus === "glutes") return few ? pick("glutes", "fbw") : days === "4" ? pick("glutes", "split") : pick("split", "glutes");
    return few ? pick("fbw", "glutes") : days === "4" ? pick("split", "glutes") : pick("split", "fbw");
  }
  if (perWeek === 2) return pick("fbw", "split");
  if (few) return pick("fbw", "ppl");
  // Six days of push-pull-legs are too much to start with.
  if (days === "5-6" && level === "experienced") return focus === "strength" ? pick("split", "ppl") : pick("ppl", "split");
  // For a beginner the second plan stays the three-day one.
  return [planName("split", who, 4), planName(focus === "muscle" ? "ppl" : "fbw", who, 3)];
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
  ppl: "Osobno pchanie, ciągnięcie i nogi. Najlepiej działa przy 6 dniach, bo wtedy każdą część ćwiczysz dwa razy.",
  glutes: "Całe ciało, a na każdym treningu dodatkowo pośladki.",
};
/** Where another number of days changes what the plan is. */
const VARIANT_WHY: Partial<Record<PlanKind, Record<number, string>>> = {
  split: {
    2: "Jeden dzień na górę ciała, drugi na dół. Każdą część ćwiczysz raz w tygodniu.",
    3: "Góra, dół i jeden trening całego ciała. Każdą część ćwiczysz dwa razy w tygodniu.",
  },
  ppl: { 6: "Osobno pchanie, ciągnięcie i nogi, każde dwa razy w tygodniu. Za drugim razem z innymi ćwiczeniami." },
};

/** How often and why, for a built-in plan's name. */
export function aboutPlan(name: string): { week: string; why: string } | null {
  const kind = (Object.keys(PLAN_NAMES) as PlanKind[]).find((k) => name.startsWith(PLAN_NAMES[k]));
  if (!kind) return null;
  const days = VARIANTS[kind].find((n) => name.endsWith(` ${n} dni`)) ?? VARIANTS[kind][0]!;
  const week = kind === "ppl" && days === 3 ? "3 lub 6 dni w tygodniu" : `${days} dni w tygodniu`;
  return { week, why: VARIANT_WHY[kind]?.[days] ?? WHY[kind] };
}

/** "Pomiń" on the survey (#578, ADR 112): Start proposes no plan any more. Kept on the device, separately for each account. */
export const planMatchSkipKey = (userId: string): string => `planMatchSkipped:${userId}`;
