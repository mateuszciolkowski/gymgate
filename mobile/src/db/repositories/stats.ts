import { asc, count, eq, inArray, max } from "drizzle-orm";
import {
  allExerciseStats,
  exerciseStats,
  overview,
  progression,
  progressionSeries,
  type ExerciseStatsResult,
  type ProgressionPoint,
  type StatsWorkoutRow,
} from "../../domain/stats";
import type { ExerciseProgression, StatsOverview, StatsProgressMetric } from "../../domain/types";
import { workoutItems, workoutSets, workouts } from "../schema";
import type { Db } from "../types";
import { inChunks } from "./common";

/** Completed workouts with items and sets: the input of domain/stats.ts (statistics are never stored). */
export function loadCompletedForStats(db: Db): StatsWorkoutRow[] {
  const ws = db.select().from(workouts).where(eq(workouts.status, "COMPLETED")).all();
  const items = inChunks(
    ws.map((w) => w.id),
    (c) => db.select().from(workoutItems).where(inArray(workoutItems.workoutId, c)).orderBy(asc(workoutItems.orderInWorkout)).all(),
  );
  const sets = inChunks(
    items.map((i) => i.id),
    (c) => db.select().from(workoutSets).where(inArray(workoutSets.itemId, c)).orderBy(asc(workoutSets.setNumber)).all(),
  );
  const setsByItem = new Map<string, typeof sets>();
  for (const s of sets) {
    const list = setsByItem.get(s.itemId);
    if (list) list.push(s);
    else setsByItem.set(s.itemId, [s]);
  }
  const itemsByWorkout = new Map<string, typeof items>();
  for (const i of items) {
    const list = itemsByWorkout.get(i.workoutId);
    if (list) list.push(i);
    else itemsByWorkout.set(i.workoutId, [i]);
  }
  return ws.map((w) => ({
    id: w.id,
    status: w.status,
    workoutDate: w.workoutDate,
    createdAt: w.createdAt,
    gymId: w.gymId,
    items: (itemsByWorkout.get(w.id) ?? []).map((i) => ({ ...i, sets: setsByItem.get(i.id) ?? [] })),
  }));
}

/**
 * Cheap fingerprint of everything `loadCompletedForStats` reads: row counts and newest `updatedAt` of the completed
 * workouts, their items and their sets (three aggregate queries, no row hydration). A set tap in a DRAFT workout
 * leaves it unchanged; completing, deleting, editing or pulling a completed workout changes it.
 */
export function completedStatsKey(db: Db): string {
  const w = db.select({ n: count(), m: max(workouts.updatedAt) }).from(workouts).where(eq(workouts.status, "COMPLETED")).get();
  const i = db
    .select({ n: count(), m: max(workoutItems.updatedAt) })
    .from(workoutItems)
    .innerJoin(workouts, eq(workoutItems.workoutId, workouts.id))
    .where(eq(workouts.status, "COMPLETED"))
    .get();
  const s = db
    .select({ n: count(), m: max(workoutSets.updatedAt) })
    .from(workoutSets)
    .innerJoin(workoutItems, eq(workoutSets.itemId, workoutItems.id))
    .innerJoin(workouts, eq(workoutItems.workoutId, workouts.id))
    .where(eq(workouts.status, "COMPLETED"))
    .get();
  return [w, i, s].map((r) => `${r?.n ?? 0}:${r?.m ?? ""}`).join("|");
}

const statsCache = new WeakMap<Db, { key: string; stats: Map<string, ExerciseStatsResult> }>();

/** `getAllStats` by exercise id, recomputed only when `key` (see `completedStatsKey`) differs from the last call on this database. */
export function statsMapForKey(db: Db, key: string): Map<string, ExerciseStatsResult> {
  const hit = statsCache.get(db);
  if (hit && hit.key === key) return hit.stats;
  const stats = new Map(getAllStats(db).map((s) => [s.exerciseId, s]));
  statsCache.set(db, { key, stats });
  return stats;
}

/** Same as `new Map(getAllStats(db)...)` but served from the cache while the completed workouts are unchanged. */
export const getStatsMap = (db: Db): Map<string, ExerciseStatsResult> => statsMapForKey(db, completedStatsKey(db));

export const getStatsOverview = (db: Db, now: Date = new Date()): StatsOverview => overview(loadCompletedForStats(db), now);

export const getAllStats = (db: Db): ExerciseStatsResult[] => allExerciseStats(loadCompletedForStats(db));

export const getExerciseStats = (db: Db, exerciseId: string): ExerciseStatsResult | null =>
  exerciseStats(loadCompletedForStats(db), exerciseId);

export function getProgression(
  db: Db,
  exerciseId: string,
  opts: { metric?: StatsProgressMetric; from?: string; to?: string } = {},
): ExerciseProgression {
  const points: ProgressionPoint[] = progression(loadCompletedForStats(db), exerciseId, opts);
  return progressionSeries(exerciseId, points, opts.metric);
}
