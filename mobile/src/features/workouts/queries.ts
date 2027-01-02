import { useCallback, useEffect, useMemo, useState } from "react";
import { completedStatsKey, getActiveWorkout, getProfile, hasFinishedWorkout, planOfWorkout, statsMapForKey, getWorkout, listPlans, listPlansForWorkoutPicker, listWorkouts, listExercises } from "@/db/repositories";
import type { Db } from "@/db/types";
import { recordSetIndex, workoutRecords, type WorkoutRecord } from "@/domain/workoutSummary";
import { timedStats } from "@/domain/timedSets";
import { computePreviousSets } from "@/domain/previousSets";
import { parseBodyWeights, weightOn } from "@/domain/bodyWeight";
import { waitingTips } from "@/domain/coachTip";
import { exerciseHistory } from "@/domain/progression";
import { localDayString } from "@/domain/workoutDates";
import { computeWorkoutElapsed } from "@/domain/workoutTimer";
import type { Workout } from "@/domain/types";
import { useDb, useDbQuery } from "@/providers";
import { getClockOffset } from "@/sync/clock";
import { initialPullDone } from "@/sync";
import { deviceGoals } from "@/features/settings/progressionStore";
import type { ItemMachineView } from "@/domain/machineSetups";
import { machineKeyOf, readMachineContext, readRecordPlace } from "./machineContext";

/** Trainings tab: every workout (newest first), the weekly goals for the summary card and the built-in plans for the empty list (#209). */
export function useTrainings(active = true) {
  const read = useCallback(
    (db: Db) => {
      const workouts = listWorkouts(db);
      return { workouts, place: readRecordPlace(db, workouts), goals: getProfile(db)?.weeklyGoals ?? deviceGoals(), builtinPlans: listPlans(db, "builtin", "") };
    },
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
        plan: planOfWorkout(db, id),
        sentTips: workout?.status === "DRAFT" ? (getProfile(db)?.coachTips ?? null) : null,
        machineKey: machineKeyOf(db, workout?.gymId),
        /** Today's body weight from the account log, for bodyweight exercises' suggestions (ADR 039). */
        bodyKg: weightOn(parseBodyWeights(getProfile(db)?.bodyWeights), localDayString(new Date()))?.kg ?? null,
      };
    },
    [id],
  );
  const { machineKey, sentTips, ...data } = useDbQuery(read);
  const stats = useAllStats();
  // Previous sessions only change when this workout's exercises (or their machines) do: not re-hydrating the whole history on every set.
  const { db } = useDb();
  const w = data.workout;
  const exerciseKey = w?.items.map((i) => `${i.id}:${i.exerciseId}:${i.gymMachineId ?? ""}:${i.usualRatio ? 1 : 0}`).join(",") ?? "";
  const workoutDate = w?.status === "DRAFT" ? w.workoutDate : null;
  const { recordOf, previous, times, history, machineViews, gymId } = useMemo(() => {
    const all = listWorkouts(db);
    const m = w ? readMachineContext(db, w, all) : null;
    const place = readRecordPlace(db, all);
    return {
      recordOf: w && workoutDate ? (item: Workout["items"][number]) => recordSetIndex(item, w, all, place) : undefined,
      previous: computePreviousSets(all, id, m?.setupOf, m?.currentSetupOf),
      times: timedStats(all),
      history: workoutDate ? exerciseHistory(all, { id, workoutDate }, m?.setupOf, m?.currentSetupOf, m?.elsewhereOf) : null,
      machineViews: m?.items ?? new Map<string, ItemMachineView>(),
      gymId: m?.gymId ?? null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, exerciseKey, machineKey, workoutDate]);
  // What the coach asks for (ADR 177) is for the workout in progress only.
  const tipsKey = JSON.stringify(sentTips);
  const coachTips = useMemo(
    () => (sentTips ? waitingTips(sentTips, listWorkouts(db)) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, id, tipsKey],
  );
  // Only for a finished workout, again after each edit of it (#501).
  const records = useMemo((): readonly WorkoutRecord[] => {
    if (w?.status !== "COMPLETED") return [];
    const all = listWorkouts(db);
    return workoutRecords(all, readRecordPlace(db, all)).get(id) ?? [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, id, w, machineKey]);
  return { ...data, records, recordOf, stats, previous, times, history, coachTips, machineViews, gymId };
}

export function usePlansForNewWorkout(userId: string) {
  return useDbQuery(useCallback((db: Db) => listPlansForWorkoutPicker(db, userId), [userId]));
}

export function useExercises(active = true) {
  return useDbQuery(useCallback((db: Db) => listExercises(db), []), active);
}

export function useHasFinishedWorkout(): boolean {
  return useDbQuery(useCallback((db: Db) => hasFinishedWorkout(db), []));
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
