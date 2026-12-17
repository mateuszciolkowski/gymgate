import { useCallback } from "react";
import { getProfile, listExercises, listGyms, listMachines, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { allExerciseStats, currentFirstSets, overview, progression, setSummaries } from "@/domain/stats";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/domain/muscleLoad";
import { weeklyHistory, weeklyStreak } from "@/domain/weeklyStreak";
import { goalHistory, loadWeightStep } from "@/features/settings/progressionStore";
import { exerciseMachines } from "@/features/workouts/machineContext";
import { convertSeries } from "@/domain/machineRatio";
import { bestE1RM, sessionSeries } from "@/domain/strengthMetrics";
import { useDbQuery } from "@/providers";

/** Everything the stats list needs, computed from the local database (no network). */
export function useStats(active = true) {
  return useDbQuery(
    useCallback((db: Db) => {
      const rows = loadCompletedForStats(db);
      const exercises = new Map(listExercises(db).map((e) => [e.id, e]));
      const names = new Map([...exercises].map(([id, e]) => [id, e.name]));
      const withExercises = rows.map((w) => ({
        ...w,
        items: w.items.flatMap((i) => {
          const exercise = exercises.get(i.exerciseId);
          return exercise ? [{ exercise, sets: i.sets }] : [];
        }),
      }));
      const muscles = MUSCLE_PERIODS.map((p) => recentMuscleLoad(withExercises, new Date(), p.days));
      const goals = goalHistory(getProfile(db)?.weeklyGoals);
      return { overview: overview(rows), streak: weeklyStreak(rows, new Date(), undefined, goals), weeks: weeklyHistory(rows, new Date(), undefined, goals), stats: allExerciseStats(rows), current: currentFirstSets(rows), names, muscles };
    }, []),
    active,
  );
}

export function useExerciseHistory(exerciseId: string) {
  return useDbQuery(
    useCallback(
      (db: Db) => {
        const rows = loadCompletedForStats(db);
        const stat = allExerciseStats(rows).find((s) => s.exerciseId === exerciseId) ?? null;
        const all = listExercises(db);
        const exercise = all.find((e) => e.id === exerciseId) ?? null;
        const series = {
          weight: sessionSeries(rows, exerciseId, "weight"),
          e1rm: sessionSeries(rows, exerciseId, "e1rm"),
          volume: sessionSeries(rows, exerciseId, "volume"),
        };
        const equipment = new Map(all.map((e) => [e.id, e.equipment]));
        const machines = exerciseMachines({
          exerciseId,
          equipmentOf: (id) => equipment.get(id),
          workouts: rows,
          machines: listMachines(db),
          gymNames: Object.fromEntries(listGyms(db).map((g) => [g.id, g.name])),
          defaultGymId: getProfile(db)?.defaultGymId ?? null,
          step: loadWeightStep(),
          now: new Date().toISOString(),
        });
        // Trend chart (#304): every point converted to the usual machine; points on an unknown machine are left out.
        const convert = (points: typeof series.weight) => (machines ? convertSeries(points, machines.sessions, machines.ratios) : { points, skipped: 0 });
        const trend = { weight: convert(series.weight), e1rm: convert(series.e1rm), volume: convert(series.volume) };
        return {
          stat,
          exercise,
          name: exercise?.name ?? null,
          isAdmin: getProfile(db)?.isAdmin ?? false,
          points: progression(rows, exerciseId),
          series,
          trend: { weight: trend.weight.points, e1rm: trend.e1rm.points, volume: trend.volume.points },
          skipped: trend.weight.skipped,
          machines,
          summaries: setSummaries(rows, exerciseId),
          e1rm: bestE1RM(rows, exerciseId),
        };
      },
      [exerciseId],
    ),
  );
}
