import { groupPlanDays, type DayFields, type PlanGroup } from "./planDays";
import type { StarterWho } from "./starterPlans";

/** The plan survey on Start (ADR 100, fixture `planMatch.json`). A skipped question leaves its answer out. */
export interface PlanAnswers {
  who?: StarterWho;
  level?: "new" | "experienced";
  days?: "2-3" | "4" | "5-6";
  focus?: "all" | "glutes";
}

export type PlanQuestion = keyof PlanAnswers;

export const PLAN_QUESTIONS: Record<PlanQuestion, { title: string; options: readonly { value: string; label: string }[] }> = {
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
      { value: "2-3", label: "2–3 dni" },
      { value: "4", label: "4 dni" },
      { value: "5-6", label: "5–6 dni" },
    ],
  },
  focus: {
    title: "Na czym najbardziej Ci zależy?",
    options: [
      { value: "all", label: "Całe ciało" },
      { value: "glutes", label: "Pośladki" },
    ],
  },
};

/** The questions asked, in order: days only when they change the plan (a beginner gets the same one), focus only for women. */
export function planQuestions({ who, level }: PlanAnswers): PlanQuestion[] {
  return ["who", "level", ...(level === "new" ? [] : (["days"] as const)), ...(who === "women" ? (["focus"] as const) : [])];
}

type PlanKind = "fbw" | "split" | "ppl" | "glutes";

const PLAN_NAMES: Record<PlanKind, string> = { fbw: "FBW", split: "Góra/dół", ppl: "Push-pull-legs", glutes: "Pośladki i całe ciało" };

const planName = (kind: PlanKind, who: StarterWho | undefined) => `${PLAN_NAMES[kind]} ${who === "women" ? "Kobieta" : "Mężczyzna"}`;

/** Names of the two built-in plans that fit, best first. */
export function matchPlans({ who, level = "new", days = "2-3", focus = "all" }: PlanAnswers): string[] {
  const pick = (first: PlanKind, second: PlanKind) => [planName(first, who), planName(second, who)];
  const few = level === "new" || days === "2-3";
  if (who === "women" && focus === "glutes") return few ? pick("glutes", "fbw") : pick("split", "glutes");
  if (level === "new") return pick("fbw", "split");
  if (few) return pick("fbw", who === "women" ? "glutes" : "ppl");
  if (days === "4" || who === "women") return pick("split", "fbw");
  return pick("ppl", "split");
}

/** The matching built-in plans that are on the device, best first, each with its days in order. */
export function offeredPlans<P extends DayFields & { creatorUserId: string | null }>(plans: readonly P[], answers: PlanAnswers): PlanGroup<P>[] {
  const groups = groupPlanDays(plans.filter((p) => p.creatorUserId === null));
  return matchPlans(answers).flatMap((name) => groups.find((g) => g.programId && g.name === name) ?? []);
}

const ABOUT: Record<PlanKind, { week: string; why: string }> = {
  fbw: { week: "3 dni w tygodniu", why: "Na każdym treningu ćwiczysz całe ciało. Prosty plan, w którym opuszczony dzień mało zmienia." },
  split: { week: "4 dni w tygodniu", why: "Raz góra, raz dół ciała. Każdą część ćwiczysz dwa razy w tygodniu." },
  ppl: { week: "3 lub 6 dni w tygodniu", why: "Osobno pchanie, ciągnięcie i nogi. Najlepiej działa przy 6 dniach, bo wtedy każdą część ćwiczysz dwa razy." },
  glutes: { week: "3 dni w tygodniu", why: "Całe ciało, a na każdym treningu dodatkowo pośladki." },
};

/** How often and why, for a built-in plan's name. */
export function aboutPlan(name: string): { week: string; why: string } | null {
  const kind = (Object.keys(PLAN_NAMES) as PlanKind[]).find((k) => name.startsWith(PLAN_NAMES[k]));
  return kind ? ABOUT[kind] : null;
}
