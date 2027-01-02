import { aliasMatch, withoutSlang } from "./exerciseAliases";
import { exactMatch, fuzzyMatch } from "./fuzzyMatch";
import { MUSCLE_GROUPS } from "./muscleGroups";
import { bodyPartLabel, bodyPartOf, bodyParts, exerciseMuscles, exercisePrimaryMuscles, muscleLabel, MUSCLES } from "./muscles";
import { formatNumber } from "./numberFormat";
import { timeText } from "./timedSets";
import { localDayString } from "./workoutDates";

export interface FilterableExercise {
  id: string;
  name: string;
  muscleGroups: string[];
  primaryMuscleGroups?: string[] | null;
  muscles?: string[] | null;
  primaryMuscles?: string[] | null;
  creatorUserId?: string | null;
}

export interface ExerciseFilter {
  userId: string;
  query: string;
  /** Detailed muscles picked in the filter (a body part picks all of its muscles); empty or missing = all. */
  muscles?: readonly string[];
  onlyMine?: boolean;
  /** Exercises already in the workout (picker only). */
  excludeIds?: ReadonlySet<string>;
  /** Finished workouts per exercise id: the most done come first (#505). */
  uses?: ReadonlyMap<string, number>;
}

export const groupLabel = (group: string) => MUSCLE_GROUPS.find((m) => m.value === group)?.label ?? group;

/** Labels of the body parts an exercise mainly works ("Nogi", "Pośladki"): the tags on exercise cards (#304). */
export const mainPartLabels = (e: Parameters<typeof exercisePrimaryMuscles>[0]): string[] =>
  bodyParts(exercisePrimaryMuscles(e)).map(bodyPartLabel);

let asked = { q: "", named: false };
/** The query is a muscle's name as it stands: then it is no typo of another one ("triceps" is not "biceps"). */
function namesMuscle(q: string): boolean {
  if (asked.q !== q) asked = { q, named: MUSCLES.some((m) => [m.value, m.label, bodyPartLabel(m.part)].some((name) => exactMatch(name, q))) };
  return asked.named;
}

/** The query matches a detailed muscle by enum value, Polish label or its body part's label (ADR 029). */
const muscleMatches = (m: string, query: string) => {
  const q = withoutSlang(query);
  const matches = namesMuscle(q) ? exactMatch : fuzzyMatch;
  return matches(m, q) || matches(muscleLabel(m), q) || matches(bodyPartLabel(bodyPartOf(m)), q);
};

/** A typo is forgiven in the exercise's name too, but the name of a muscle is none: "klatka" does not find "Martwy ciąg klasyczny". */
const nameMatches = (name: string, q: string) => (namesMuscle(withoutSlang(q)) ? exactMatch : fuzzyMatch)(name, q);

/** Lowest first: the name holds the query's words, another name of it does (#497; weaker than the name, owner), a primary muscle (or the name with a typo), a secondary one; the muscle filter adds one for a secondary match (PWA exerciseRank). */
function rank(e: FilterableExercise, q: string, muscles: readonly string[]): number {
  const primary = exercisePrimaryMuscles(e);
  const byQuery = !q || exactMatch(e.name, q) ? 0 : aliasMatch(e.name, q) ? 0.5 : !nameMatches(e.name, q) && !primary.some((m) => muscleMatches(m, q)) ? 2 : 1;
  const byMuscle = muscles.length > 0 && !primary.some((m) => muscles.includes(m)) ? 1 : 0;
  return byQuery + byMuscle;
}

/**
 * Order of ExerciseList.tsx in the PWA; the query also matches the Polish group labels (D-18).
 * Primary-group matches come before secondary-only ones, the most done first inside, then A-Z (fixture `exerciseSearch.json`, ranking).
 */
export function filterExercises<T extends FilterableExercise>(all: T[], f: ExerciseFilter): T[] {
  const q = f.query.trim();
  const picked = f.muscles ?? [];
  const listed = all
    .filter((e) => picked.length === 0 || exerciseMuscles(e).some((m) => picked.includes(m)))
    .filter((e) => e.creatorUserId == null || e.creatorUserId === "1" || e.creatorUserId === f.userId)
    .filter((e) => !f.excludeIds?.has(e.id))
    .filter((e) => !q || nameMatches(e.name, q) || aliasMatch(e.name, q) || exerciseMuscles(e).some((m) => muscleMatches(m, q)))
    .filter((e) => !f.onlyMine || e.creatorUserId === f.userId);
  const ranks = new Map(listed.map((e) => [e, rank(e, q, picked)]));
  return listed.sort((a, b) => ranks.get(a)! - ranks.get(b)! || byUse(f.uses)(a, b));
}

/** Exercises done most often first, then A-Z (#505); `uses` = finished workouts with the exercise. Fixture `exerciseSearch.json` (ranking). */
export const byUse = (uses: ReadonlyMap<string, number> | undefined) => (a: { id: string; name: string }, b: { id: string; name: string }): number =>
  (uses?.get(b.id) ?? 0) - (uses?.get(a.id) ?? 0) || a.name.localeCompare(b.name, "pl");

export const RECENT_LIMIT = 8;

/** Splits a listed (filtered, A-Z) set of exercises: the last used on top, newest first (#170); fixture `shared/parity/recentExercises.json`. */
export function splitRecent<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): { recent: T[]; rest: T[] } {
  const recent = doneExercises(list, lastUsed).slice(0, RECENT_LIMIT);
  return { recent, rest: list.filter((e) => !recent.includes(e)) };
}

/** The "Wykonywane" filter (#304): only the exercises the user has done, last done first, ties keep the list order. */
export function doneExercises<T extends { id: string }>(list: T[], lastUsed: ReadonlyMap<string, string>): T[] {
  const time = (e: T) => new Date(lastUsed.get(e.id) ?? 0).getTime();
  return list.filter((e) => lastUsed.has(e.id)).sort((a, b) => time(b) - time(a));
}

export interface LastWorkoutPick {
  exerciseId: string;
  /** Compact sets of the exercise: "60 kg × 8 × 3", "+10 kg × 8", "12 powt." (ADR 039). */
  summary: string;
}

interface PickWorkout {
  status: string;
  workoutDate: string;
  items: Array<{ exerciseId: string; orderInWorkout: number; sets: Array<{ setNumber: number; weight: string | number; repetitions: number; durationSeconds?: number | null; warmUp?: boolean | null }> }>;
}

const WEEKDAYS = ["niedz.", "pon.", "wt.", "śr.", "czw.", "pt.", "sob."];

function newestCompleted(workouts: readonly PickWorkout[]): PickWorkout | undefined {
  let last: PickWorkout | undefined;
  for (const w of workouts) {
    if (w.status === "COMPLETED" && (!last || new Date(w.workoutDate).getTime() > new Date(last.workoutDate).getTime())) last = w;
  }
  return last;
}

/**
 * Header of the picker section with the last workout's exercises: "Z ostatniego treningu · pon. 14.12" (the workout's
 * local day, `timeZone` is for tests). Empty when there is no completed workout. Fixture `shared/parity/recentExercises.json`.
 */
export function lastWorkoutLabel(workouts: readonly PickWorkout[], timeZone?: string): string {
  const last = newestCompleted(workouts);
  if (!last) return "";
  const [y, m, d] = localDayString(new Date(last.workoutDate), timeZone).split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `Z ostatniego treningu · ${weekday} ${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
}

/**
 * Exercises of the newest COMPLETED workout in workout order, each with a summary of its sets (section "Z ostatniego treningu" in the picker,
 * #340); equal consecutive sets are grouped ("60 kg × 8 × 3"). Excluded exercises and ones without sets are skipped.
 * A bodyweight exercise (ADR 039) shows the added load ("+10 kg × 8") or just the reps ("8 powt."). Fixture `shared/parity/recentExercises.json`.
 */
export function lastWorkoutPicks(
  workouts: readonly PickWorkout[],
  bodyweight: ReadonlySet<string>,
  exclude: ReadonlySet<string>,
): LastWorkoutPick[] {
  const last = newestCompleted(workouts);
  const picks: LastWorkoutPick[] = [];
  for (const item of [...(last?.items ?? [])].sort((a, b) => a.orderInWorkout - b.orderInWorkout)) {
    if (exclude.has(item.exerciseId) || item.sets.length === 0 || picks.some((p) => p.exerciseId === item.exerciseId)) continue;
    const groups: Array<{ weight: number; reps: number; count: number; seconds?: number }> = [];
    for (const s of [...item.sets].sort((a, b) => a.setNumber - b.setNumber)) {
      const prev = groups[groups.length - 1];
      if (prev && prev.weight === Number(s.weight) && prev.reps === s.repetitions && prev.seconds === (s.durationSeconds ?? undefined)) prev.count++;
      else groups.push({ weight: Number(s.weight), reps: s.repetitions, count: 1, seconds: s.durationSeconds ?? undefined });
    }
    const body = bodyweight.has(item.exerciseId);
    const summary = groups
      .map((g) => {
        const set = g.seconds !== undefined ? `${body && g.weight > 0 ? "+" : ""}${timeText({ seconds: g.seconds, weight: g.weight })}` : body ? (g.weight > 0 ? `+${formatNumber(g.weight)} kg × ${g.reps}` : `${g.reps} powt.`) : `${formatNumber(g.weight)} kg × ${g.reps}`;
        return g.count > 1 ? `${set} × ${g.count}` : set;
      })
      .join(", ");
    picks.push({ exerciseId: item.exerciseId, summary });
  }
  return picks;
}
