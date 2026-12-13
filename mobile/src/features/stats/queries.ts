import { useCallback } from "react";
import { getProfile, listExercises, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { allExerciseStats, currentFirstSets, overview, progression, setSummaries } from "@/domain/stats";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/domain/muscleLoad";
import { weeklyHistory, weeklyStreak } from "@/domain/weeklyStreak";
import { goalHistory } from "@/features/settings/progressionStore";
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
        const exercise = listExercises(db).find((e) => e.id === exerciseId) ?? null;
        return {
          stat,
          exercise,
          name: exercise?.name ?? null,
          isAdmin: getProfile(db)?.isAdmin ?? false,
          points: progression(rows, exerciseId),
          summaries: setSummaries(rows, exerciseId),
          series: {
            weight: sessionSeries(rows, exerciseId, "weight"),
            e1rm: sessionSeries(rows, exerciseId, "e1rm"),
            volume: sessionSeries(rows, exerciseId, "volume"),
          },
          e1rm: bestE1RM(rows, exerciseId),
        };
      },
      [exerciseId],
    ),
  );
}
