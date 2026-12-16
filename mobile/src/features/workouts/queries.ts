import { useCallback, useEffect, useMemo, useState } from "react";
import { completedStatsKey, getActiveWorkout, getProfile, getPlan, listGyms, listMachines, statsMapForKey, getWorkout, listPlans, listPlansForWorkoutPicker, listWorkouts, listExercises } from "@/db/repositories";
import type { Db } from "@/db/types";
import { computePreviousSets } from "@/domain/previousSets";
import { exerciseHistory } from "@/domain/progression";
import { computeWorkoutElapsed } from "@/domain/workoutTimer";
import type { Workout } from "@/domain/types";
import { useDb, useDbQuery } from "@/providers";
import { getClockOffset } from "@/sync/clock";
import { initialPullDone } from "@/sync";
import { deviceGoals, loadWeightStep } from "@/features/settings/progressionStore";
import { machineContext, type ItemMachineView } from "./machineContext";

/** Trainings tab: every workout (newest first), the weekly goals for the summary card and the built-in plans for the empty list (#209). */
export function useTrainings(active = true) {
  const read = useCallback(
    (db: Db) => ({ workouts: listWorkouts(db), goals: getProfile(db)?.weeklyGoals ?? deviceGoals(), builtinPlans: listPlans(db, "builtin", "") }),
    [],
  );
  return useDbQuery(read, active);
}

export function useWorkout(id: string): Workout | null {
  return useDbQuery(useCallback((db: Db) => getWorkout(db, id), [id]));
}

export function useActiveWorkout(): Workout | null {
  return useDbQuery(useCallback((db: Db) => getActiveWorkout(db), []));
}

/**
 * Statistics of every exercise by id. The history is re-read only when the completed workouts change (cheap
 * fingerprint, not on every database write such as a set tap); the screen and the Live Activity share one result.
 */
export function useAllStats() {
  const { db } = useDb();
  const key = useDbQuery(useCallback((d: Db) => completedStatsKey(d), []));
  return useMemo(() => statsMapForKey(db, key), [db, key]);
}

/**
 * Everything the workout screen needs besides the workout: previous sessions' sets and the stats of every exercise,
 * and the machine of each machine-type item (#304), whose setup also narrows "Ostatnio" and the assistant.
 */
export function useWorkoutScreen(id: string) {
  const read = useCallback(
    (db: Db) => {
      const workout = getWorkout(db, id);
      return {
        workout,
        plan: workout?.workoutPlanId ? getPlan(db, workout.workoutPlanId) : null,
        machines: listMachines(db),
        gyms: listGyms(db),
        defaultGymId: getProfile(db)?.defaultGymId ?? null,
      };
    },
    [id],
  );
  const { machines, gyms, defaultGymId, ...data } = useDbQuery(read);
  const stats = useAllStats();
  // Previous sessions only change when this workout's exercises (or their machines) do: not re-hydrating the whole history on every set.
  const { db } = useDb();
  const w = data.workout;
  const exerciseKey = w?.items.map((i) => `${i.id}:${i.exerciseId}:${i.gymMachineId ?? ""}:${i.usualRatio ? 1 : 0}`).join(",") ?? "";
  const machineKey = [w?.gymId, defaultGymId, ...machines.map((m) => `${m.id}:${m.gymId}:${m.name}`), ...gyms.map((g) => `${g.id}:${g.name}`)].join(",");
  const workoutDate = w?.status === "DRAFT" ? w.workoutDate : null;
  const { previous, history, machineViews } = useMemo(() => {
    const all = listWorkouts(db);
    const gymNames = Object.fromEntries(gyms.map((g) => [g.id, g.name]));
    if (w?.gymId && w.gymName && !gymNames[w.gymId]) gymNames[w.gymId] = w.gymName;
    const m = w ? machineContext({ workout: w, workouts: all, machines, gymNames, defaultGymId, step: loadWeightStep(), now: new Date().toISOString() }) : null;
    return {
      previous: computePreviousSets(all, id, m?.setupOf, m?.currentSetupOf),
      history: workoutDate ? exerciseHistory(all, { id, workoutDate }, m?.setupOf, m?.currentSetupOf) : null,
      machineViews: m?.items ?? new Map<string, ItemMachineView>(),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, exerciseKey, machineKey, workoutDate]);
  return { ...data, stats, previous, history, machineViews };
}

export function usePlansForNewWorkout(userId: string) {
  return useDbQuery(useCallback((db: Db) => listPlansForWorkoutPicker(db, userId), [userId]));
}

export function useExercises(active = true) {
  return useDbQuery(useCallback((db: Db) => listExercises(db), []), active);
}

/** True once the first full pull finished (until then the app shows "pobieranie danych"). */
export function useInitialPullDone(): boolean {
  return useDbQuery(useCallback((db: Db) => initialPullDone(db), []));
}

/**
 * Seconds of a DRAFT workout, recomputed every second from its timestamps (so it is right after backgrounding,
 * a locked screen or a killed app). One function for the workout screen and the bottom bar (D-16).
 */
export function useWorkoutElapsed(workout: Workout | null): number {
  const { db } = useDb();
  const [now, setNow] = useState(() => Date.now());
  const running = workout !== null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return workout ? computeWorkoutElapsed(workout, now + getClockOffset(db)).elapsed : 0;
}
