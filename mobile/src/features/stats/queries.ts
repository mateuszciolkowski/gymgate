import { gymNamesById } from "@/domain/gymSearch";
import { usualReps } from "@/domain/progression";
import type { WeightUnit } from "@/domain/weightUnit";
import { useCallback } from "react";
import { getProfile, listExercises, listGyms, listMachines, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { allExerciseStats, currentFirstSets, overview, progression, setSummaries } from "@/domain/stats";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/domain/muscleLoad";
import { weeklyMuscleSets } from "@/domain/weeklyCharts";
import { weeklyHistory, weeklyStreak } from "@/domain/weeklyStreak";
import { deviceGoals, goalHistory, loadWeightStep } from "@/features/settings/progressionStore";
import { exerciseMachines } from "@/domain/machineSetups";
import { convertSeries, homeGymId, isMachineExercise } from "@/domain/machineRatio";
import { NO_GYM, exerciseGyms, gymLabel, gymSetupResults, itemGym, workoutsAtGym } from "@/domain/gymResults";
import { bestE1RM, bodyweightRecord, sessionSeries } from "@/domain/strengthMetrics";
import { shownTimes, timedStats } from "@/domain/timedSets";
import { parseBodyWeights, weightOn } from "@/domain/bodyWeight";
import { localDayString } from "@/domain/workoutDates";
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
      // "Twoje osiągnięcia" (ADR 112): the same workouts with the exercise names.
      const workouts = rows.map((w) => ({ ...w, items: w.items.map((i) => ({ ...i, exercise: exercises.get(i.exerciseId) })) }));
      const muscles = MUSCLE_PERIODS.map((p) => recentMuscleLoad(withExercises, new Date(), p.days));
      const goals = goalHistory(getProfile(db)?.weeklyGoals);
      const stats = allExerciseStats(rows);
      // Exercises done without load: the record is the most reps in one set, not "0 kg" (ADR 039).
      const mostReps = new Map(stats.filter((s) => !Number(s.maxWeight)).map((s) => [s.exerciseId, bodyweightRecord(rows, s.exerciseId)?.reps ?? s.maxWeightReps]));
      // Shown in time (ADR 128) in place of the weight.
      const timed = timedStats(rows);
      const times = new Map(stats.flatMap((s) => { const t = shownTimes(timed.get(s.exerciseId), exercises.get(s.exerciseId)?.timed, s.lastReps > 0); return t ? [[s.exerciseId, t] as const] : []; }));
      return { overview: overview(rows), streak: weeklyStreak(rows, new Date(), undefined, goals), weeks: weeklyHistory(rows, new Date(), undefined, goals), stats, times, mostReps, current: currentFirstSets(rows), names, muscles, muscleSets: weeklyMuscleSets(withExercises, new Date()), workouts, goals: getProfile(db)?.weeklyGoals ?? deviceGoals() };
    }, []),
    active,
  );
}

/**
 * The exercise screen's data. `pickedGym` (null = "Wszystkie") narrows the chart, records and history to the sessions at
 * that gym (#304); the "Maszyny" tab and "Na siłowniach" always read every session.
 */
export function useExerciseHistory(exerciseId: string, pickedGym: string | null = null, unit: WeightUnit = "kg") {
  return useDbQuery(
    useCallback(
      (db: Db) => {
        const allRows = loadCompletedForStats(db);
        const gymMachineList = listMachines(db);
        const gymList = listGyms(db);
        const machineGym = Object.fromEntries(gymMachineList.map((m) => [m.id, m.gymId]));
        const home = homeGymId(getProfile(db)?.defaultGymId ?? null, allRows);
        const gymKeys = exerciseGyms(allRows, exerciseId, home, machineGym);
        const gym = pickedGym !== null && gymKeys.includes(pickedGym) ? pickedGym : null;
        const rows = workoutsAtGym(allRows, exerciseId, gym, home, machineGym);
        const stat = allExerciseStats(rows).find((s) => s.exerciseId === exerciseId) ?? null;
        /** Moves the default rep range to what the user really does (ADR 114). */
        const habit = usualReps(allRows, exerciseId);
        const all = listExercises(db);
        const exercise = all.find((e) => e.id === exerciseId) ?? null;
        // Bodyweight exercise (ADR 039): 1RM counts the logged body weight of each workout's day.
        const log = exercise?.equipment === "BODYWEIGHT" ? parseBodyWeights(getProfile(db)?.bodyWeights) : null;
        const bodyOn = (iso: string) => weightOn(log ?? [], localDayString(new Date(iso)));
        const bodyKgOn = log ? (iso: string) => bodyOn(iso)?.kg ?? null : undefined;
        const series = {
          weight: sessionSeries(rows, exerciseId, "weight"),
          e1rm: sessionSeries(rows, exerciseId, "e1rm", bodyKgOn),
        };
        // Measured in time (ADR 128): the longest time in place of weight and 1RM. The repetitions stay until the first timed set.
        const times = shownTimes(timedStats(rows).get(exerciseId), exercise?.timed, series.weight.length > 0);
        const equipment = new Map(all.map((e) => [e.id, e.equipment]));
        const gymNames = gymNamesById(gymList);
        const machinesOf = (list: typeof rows) =>
          exerciseMachines({
            exerciseId,
            equipmentOf: (id) => equipment.get(id),
            name: exercise?.name,
            workouts: list,
            machines: gymMachineList,
            gymNames,
            defaultGymId: getProfile(db)?.defaultGymId ?? null,
            step: loadWeightStep(),
            now: new Date().toISOString(),
            unit,
          });
        // The Trend converts within the picked gym; the "Maszyny" tab compares every machine.
        const machinesAll = machinesOf(allRows);
        const machines = gym === null ? machinesAll : machinesOf(rows);
        // Trend chart (#304): every point converted to the usual machine; points on an unknown machine stay unconverted
        // and are drawn apart, named after their machine (ADR 037).
        const label = (key: string) => machines?.cards.find((c) => c.key === key)?.label ?? key;
        const convert = (points: typeof series.weight) => {
          const out = machines ? convertSeries(points, machines.sessions, machines.ratios) : { points, unknown: [], skipped: 0 };
          return { ...out, unknown: out.unknown.map((p) => ({ ...p, label: label(p.setup) })) };
        };
        const trend = { weight: convert(series.weight), e1rm: convert(series.e1rm) };
        return {
          stat,
          times,
          exercise, habit,
          name: exercise?.name ?? null,
          isAdmin: getProfile(db)?.isAdmin ?? false,
          points: progression(rows, exerciseId),
          series,
          trend: { weight: times?.points ?? trend.weight.points, e1rm: times?.points ?? trend.e1rm.points },
          unknown: { weight: times ? [] : trend.weight.unknown, e1rm: times ? [] : trend.e1rm.unknown },
          skipped: times ? 0 : trend.weight.skipped,
          machines,
          machinesAll,
          gym,
          gymKeys,
          gymNames,
          machineNames: Object.fromEntries(gymMachineList.map((m) => [m.id, m.name])),
          gymResults: gymSetupResults(allRows, home, machineGym, (id) => isMachineExercise(equipment.get(id))).filter((r) => r.exerciseId === exerciseId),
          summaries: setSummaries(rows, exerciseId),
          // "Ostatnie treningi" timeline (ADR 064): the rows and each session's gym name.
          rows,
          sessionGyms: Object.fromEntries(
            rows.flatMap((w) => {
              const item = w.items.find((i) => i.exerciseId === exerciseId);
              const at = item && itemGym(item, w.gymId, home, machineGym);
              return at && at !== NO_GYM ? [[w.id, gymLabel(at, gymNames)]] : [];
            }),
          ) as Record<string, string>,
          e1rm: bestE1RM(rows, exerciseId, bodyKgOn),
          // The newest session's body weight says how rough the 1RM is; `empty` hides it.
          bodyweight: log
            ? { empty: log.length === 0, latest: series.weight.length > 0 ? bodyOn(series.weight.at(-1)!.workoutDate) : null, record: bodyweightRecord(rows, exerciseId) }
            : null,
        };
      },
      [exerciseId, pickedGym, unit],
    ),
  );
}
