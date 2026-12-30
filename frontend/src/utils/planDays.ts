/**
 * Plans with days (ADR 065, fixture `planDays.json`): rows sharing `programId` are the days of one plan. Each day stays a
 * full plan named "<plan> - <day>", so builds that do not know the day fields still show it. Same as the app's planDays.
 */

export interface DayFields {
  id: string;
  name: string;
  programId?: string | null;
  programName?: string | null;
  dayName?: string | null;
  dayOrder?: number | null;
}

export interface PlanGroup<P extends DayFields> {
  key: string;
  /** null = a one-day plan (the group holds just that plan). */
  programId: string | null;
  name: string;
  days: P[];
}

/** Plans as the list shows them: a plan with days once, at the place of its first day in `plans`; days in their order. */
export function groupPlanDays<P extends DayFields>(plans: readonly P[]): PlanGroup<P>[] {
  const groups: PlanGroup<P>[] = [];
  const byProgram = new Map<string, PlanGroup<P>>();
  for (const plan of plans) {
    if (!plan.programId) {
      groups.push({ key: plan.id, programId: null, name: plan.name, days: [plan] });
      continue;
    }
    let group = byProgram.get(plan.programId);
    if (!group) {
      group = { key: plan.programId, programId: plan.programId, name: plan.programName || plan.name, days: [] };
      byProgram.set(plan.programId, group);
      groups.push(group);
    }
    group.days.push(plan);
  }
  for (const g of byProgram.values()) {
    g.days.sort((a, b) => (a.dayOrder ?? 0) - (b.dayOrder ?? 0) || a.name.localeCompare(b.name, "pl"));
  }
  return groups;
}

/** The name a day shows inside its plan; the full name outside a plan with days. */
export function dayTitle(plan: Pick<DayFields, "name" | "programId" | "dayName">): string {
  return (plan.programId && plan.dayName) || plan.name;
}

/** A day's own row name, "<plan> - <day>": what builds without the day fields show. */
export function dayRowName(programName: string, dayName: string): string {
  return `${programName.trim()} - ${dayName.trim()}`;
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase("pl") === b.trim().toLocaleLowerCase("pl");

/**
 * Which plan a day joins when the form names one: the user's plan of that name (case and spaces ignored) or a new one
 * (`newId`), with that plan's spelling of the name. A day that stays in its plan keeps its order; a new day goes last.
 * Empty name = a one-day plan (null).
 */
export function programChoice(
  own: readonly DayFields[],
  programName: string,
  planId: string | null,
  newId: () => string,
): { programId: string; programName: string; dayOrder: number } | null {
  if (!programName.trim()) return null;
  const days = own.filter((p) => p.programId && p.programName && same(p.programName, programName));
  if (days.length === 0) return { programId: newId(), programName: programName.trim(), dayOrder: 0 };
  const joined = { programId: days[0]!.programId!, programName: days[0]!.programName! };
  const self = days.find((p) => p.id === planId);
  if (self) return { ...joined, dayOrder: self.dayOrder ?? 0 };
  return { ...joined, dayOrder: Math.max(...days.map((p) => p.dayOrder ?? 0)) + 1 };
}

/** Names of the user's plans with days, for the form's suggestions. */
export function ownProgramNames(own: readonly DayFields[]): string[] {
  return [...new Set(own.flatMap((p) => (p.programId && p.programName ? [p.programName] : [])))].sort((a, b) => a.localeCompare(b, "pl"));
}

/** Name offered for the user's copy of a plan with days: the plan's name, or "<name> (kopia N)" until every day name is free. */
export function programCopyName(programName: string, dayNames: readonly string[], ownNames: readonly string[]): string {
  const taken = new Set(ownNames);
  const free = (name: string) => dayNames.every((d) => !taken.has(dayRowName(name, d)));
  if (free(programName)) return programName;
  let candidate = `${programName} (kopia)`;
  for (let n = 2; !free(candidate); n++) candidate = `${programName} (kopia ${n})`;
  return candidate;
}

/** Why the typed name of a copied plan with days cannot be used, null = OK. */
export function programCopyError(name: string, dayNames: readonly string[], ownNames: readonly string[]): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (trimmed.length > 60) return "Nazwa planu może mieć maksymalnie 60 znaków";
  return dayNames.some((d) => ownNames.includes(dayRowName(trimmed, d))) ? "Masz już plan o tej nazwie" : null;
}

/**
 * Why a new plan with days (ADR 070, "+ Nowy plan") cannot take this name, null = OK: 3-60 characters, and no own plan
 * with days of that name nor own one-day plan of that name (case and spaces ignored).
 */
export function newProgramError(name: string, own: readonly DayFields[]): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 3) return "Nazwa planu musi mieć co najmniej 3 znaki";
  if (trimmed.length > 60) return "Nazwa planu może mieć maksymalnie 60 znaków";
  return own.some((p) => same(p.programId ? (p.programName ?? "") : p.name, trimmed)) ? "Masz już plan o tej nazwie" : null;
}

/** The key the account keeps for its active plan (ADR 067): a plan with days by its programId, a one-day plan by its id. */
export function planKey(plan: Pick<DayFields, "id" | "programId">): string {
  return plan.programId || plan.id;
}

/** The active plan's group among the plans; null when no plan is active or the plan is gone. */
export function activeGroup<P extends DayFields>(plans: readonly P[], key: string | null | undefined): PlanGroup<P> | null {
  if (!key) return null;
  return groupPlanDays(plans).find((g) => g.key === key) ?? null;
}

/** The active plan's days as they are offered for starting (Start and "Nowy trening"): the rotation in day order, then extra days (ADR 070). */
export const startDays = <P extends { dayOptional?: boolean | null }>(days: readonly P[]): P[] => [...days.filter((d) => !d.dayOptional), ...days.filter((d) => d.dayOptional)];

interface DoneWorkout {
  workoutPlanId?: string | null;
  workoutDate: string;
  status: string;
}

/**
 * "Zalecany dziś" (ADR 067): the day after the plan's latest completed day, in the given (day) order, wrapping round;
 * the first day when none is done. Extra days (`dayOptional`, ADR 070) are skipped. Null when no day is in the rotation.
 */
export function recommendedDayId(days: readonly { id: string; dayOptional?: boolean | null }[], workouts: readonly DoneWorkout[]): string | null {
  // Extra days (ADR 070) are never recommended and a workout on one does not move the rotation.
  const rotation = days.filter((d) => !d.dayOptional);
  if (rotation.length === 0) return null;
  let last = -1;
  let lastAt = -Infinity;
  for (const w of workouts) {
    if (w.status !== "COMPLETED" || !w.workoutPlanId) continue;
    const i = rotation.findIndex((d) => d.id === w.workoutPlanId);
    const at = Date.parse(w.workoutDate);
    if (i >= 0 && at > lastAt) {
      last = i;
      lastAt = at;
    }
  }
  return rotation[(last + 1) % rotation.length]!.id;
}

/** When the plan (or day) was last done: the date of its latest completed workout, null when never. */
export function lastDoneDate(planId: string, workouts: readonly DoneWorkout[]): string | null {
  return workouts.reduce<string | null>(
    (last, w) => (w.status === "COMPLETED" && w.workoutPlanId === planId && (!last || Date.parse(w.workoutDate) > Date.parse(last)) ? w.workoutDate : last),
    null,
  );
}

/** The days whose dayOrder changes when the plan's days take the order `orderedIds` (drag and drop, ADR 067). */
export function dayOrderChanges(days: readonly DayFields[], orderedIds: readonly string[]): { id: string; dayOrder: number }[] {
  return orderedIds.flatMap((id, i) => (days.find((d) => d.id === id)?.dayOrder === i ? [] : [{ id, dayOrder: i }]));
}

/**
 * Renaming a plan with days (ADR 068): every day row gets the new plan name and "<name> - <day>". `error` says why the
 * name cannot be used (`programCopyError` against the user's other plans; the plan's own rows do not count).
 */
export function programRename(days: readonly DayFields[], name: string, ownNames: readonly string[]): { error: string | null; changes: { id: string; name: string; programName: string }[] } {
  const mine = new Set(days.map((d) => d.name));
  const dayNames = days.map(dayTitle);
  const error = programCopyError(name, dayNames, ownNames.filter((n) => !mine.has(n)));
  if (error) return { error, changes: [] };
  const programName = name.trim();
  return { error: null, changes: days.map((d) => ({ id: d.id, name: dayRowName(programName, dayTitle(d)), programName })) };
}

/** A plan with days has one version (ADR 069): its days' highest version. */
export function programVersion(days: readonly { currentVersion?: number | null }[]): number {
  return Math.max(1, ...days.map((d) => d.currentVersion ?? 1));
}

/** How many "new version" steps each day needs to reach version `target` (ADR 069); days already there are left out. */
export function versionBumps(days: readonly { id: string; currentVersion?: number | null }[], target: number): { id: string; times: number }[] {
  return days.flatMap((d) => (target > (d.currentVersion ?? 1) ? [{ id: d.id, times: target - (d.currentVersion ?? 1) }] : []));
}

interface VersionExercise {
  exerciseId: string;
  name: string;
}

interface DayVersion {
  version: number;
  exercises: VersionExercise[];
}

export interface ExerciseChange {
  added: string[];
  removed: string[];
  reordered: boolean;
}

function exerciseChange(before: readonly VersionExercise[], after: readonly VersionExercise[]): ExerciseChange {
  const had = new Set(before.map((e) => e.exerciseId));
  const has = new Set(after.map((e) => e.exerciseId));
  const kept = (list: readonly VersionExercise[], other: Set<string>) => list.filter((e) => other.has(e.exerciseId)).map((e) => e.exerciseId);
  return {
    added: after.filter((e) => !had.has(e.exerciseId)).map((e) => e.name),
    removed: before.filter((e) => !has.has(e.exerciseId)).map((e) => e.name),
    reordered: kept(before, has).join() !== kept(after, had).join(),
  };
}

export interface ProgramVersionDay {
  id: string;
  title: string;
  /** The day's exercises in this version; null = the day had no row for it. */
  exercises: string[] | null;
  /** Against the day's previous version; null for version 1 or when the day had no previous version. */
  change: ExerciseChange | null;
}

/** The versions of a plan with days, newest first, each day with its exercises and what changed against the version before (ADR 069). */
export function programVersionHistory(
  days: readonly { id: string; title: string }[],
  histories: Readonly<Record<string, readonly DayVersion[]>>,
): { version: number; days: ProgramVersionDay[] }[] {
  const top = Math.max(1, ...Object.values(histories).flatMap((h) => h.map((v) => v.version)));
  const at = (id: string, v: number) => histories[id]?.find((h) => h.version === v) ?? null;
  const out: { version: number; days: ProgramVersionDay[] }[] = [];
  for (let v = top; v >= 1; v--) {
    out.push({
      version: v,
      days: days.map((d) => {
        const row = at(d.id, v);
        const prev = v > 1 ? at(d.id, v - 1) : null;
        return { id: d.id, title: d.title, exercises: row ? row.exercises.map((e) => e.name) : null, change: row && prev ? exerciseChange(prev.exercises, row.exercises) : null };
      }),
    });
  }
  return out;
}

/** Changes of a day inside one version (ADR 069), newest first, from the version's edit log `[{ at, exercises }]`. */
export function editSteps(edits: readonly { at: string; exercises: VersionExercise[] }[]): ({ at: string } & ExerciseChange)[] {
  const steps: ({ at: string } & ExerciseChange)[] = [];
  for (let i = 1; i < edits.length; i++) steps.push({ at: edits[i]!.at, ...exerciseChange(edits[i - 1]!.exercises, edits[i]!.exercises) });
  return steps.reverse();
}

/** The active plan's days besides the recommended one, extra days last (ADR 070). */
export function otherDays<P extends { id: string; dayOptional?: boolean | null }>(group: { days: readonly P[] }, workouts: readonly DoneWorkout[]): P[] {
  const today = recommendedDayId(group.days, workouts);
  return startDays(group.days).filter((d) => d.id !== today);
}
