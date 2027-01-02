import { useCallback, useEffect, useMemo, useRef } from "react";
import { Platform } from "react-native";
import { useActiveWorkout, useAllStats } from "@/features/workouts/queries";
import { addExerciseWithPair, addSet, getActiveWorkout, getStatsMap, listWorkouts, planOfWorkout } from "@/db/repositories";
import type { Workout } from "@/domain/types";
import { startsRestAfterSet } from "@/domain/superset";
import { computePreviousSets } from "@/domain/previousSets";
import type { Db } from "@/db/types";
import { nextFromPlan, remainingFromPlan } from "@/domain/planNext";
import { statsForDefaults, type ItemMachineView } from "@/domain/machineSetups";
import { machineKeyOf, readMachineContext } from "@/features/workouts/machineContext";
import { useAction, useDb, useDbQuery } from "@/providers";
import { RESERVE_STORAGE_KEY, USUAL_RESERVE } from "@/domain/timedSets";
import { settableWeight, unitKey } from "@/domain/weightUnit";
import { loadDeviceFlag, loadWeightStep } from "@/features/settings/progressionStore";
import { loadWeightUnit, useWeightUnits } from "@/features/settings/weightUnitStore";
import { getClockOffset } from "@/sync/clock";
import { useTheme } from "@/theme";
import { startRest } from "@/features/workouts/restTimerStore";
import { guardWrite } from "@/ui/alerts";
import { currentItem, proposedSet, readTarget, reconcile, staleDateOf, workoutToActivity, type ActivityApi, type ActivityProps, type Reconciler } from "./content";

/** iOS only; lazy so Android never touches `createLiveActivity` (it throws there in SDK 58, expo#52675). */
function iosApi(): ActivityApi {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { workoutActivity } = require("./activity") as typeof import("./activity");
  const current = () => workoutActivity.getInstances()[0];
  return {
    exists: () => workoutActivity.getInstances().length > 0,
    // Tapping the activity opens this workout (expo-router deep link), not just the app.
    start: (p) => void workoutActivity.start(p, `gymgate://workout/${p.workoutId}`, staleDateOf(p)),
    update: (p: ActivityProps) => current()?.update(p, staleDateOf(p)),
    end: () => void Promise.all(workoutActivity.getInstances().map((i) => i.end("immediate"))),
  };
}

type Plan = ReturnType<typeof planOfWorkout>;
type Previous = ReturnType<typeof computePreviousSets> | null;
type Machines = Map<string, ItemMachineView>;

/** Previous sets on each item's own machine setup and the machine views (#304), as on the workout screen. */
export function readPrevious(db: Db, workout: Workout): { previous: Previous; machines: Machines; gymId: string | null } {
  const all = listWorkouts(db);
  const m = readMachineContext(db, workout, all);
  return { previous: computePreviousSets(all, workout.id, m.setupOf, m.currentSetupOf), machines: m.items, gymId: m.gymId };
}

export function buildGuide(workout: Workout, plan: Plan, previous: Previous, stats: Map<string, { lastWeight: string; lastReps: number }>, machines: Machines, gymId: string | null = workout.gymId ?? null) {
  const added = workout.items.map((i) => i.exerciseId);
  const skipped = workout.skippedPlanExerciseIds ?? [];
  const n = nextFromPlan(plan, added, skipped);
  const total = plan?.items.length ?? 0;
  const current = currentItem(workout);
  const unit = current ? loadWeightUnit(unitKey(current.exerciseId, current.gymMachineId, gymId)) : "kg";
  const proposal = proposedSet(
      workout,
      (id) => previous?.previousSetsByExerciseId.get(id),
      // The first item of the exercise decides its setup, as `currentSetupOf`.
      (id) => statsForDefaults(stats.get(id), previous?.previousSetsByExerciseId.get(id), machines.get(workout.items.find((i) => i.exerciseId === id)?.id ?? "")),
  );
  return {
    unit,
    proposal: proposal && { ...proposal, weight: settableWeight(proposal.weight, unit, loadWeightStep()) },
    nextExerciseId: n?.exerciseId ?? null,
    nextName: (n && plan?.items.find((i) => i.exerciseId === n.exerciseId)?.exercise.name) || null,
    plan: plan ? { done: total - remainingFromPlan(plan, added, skipped), total } : null,
  };
}

/** Same content as the render path, read straight from the database (used right after a button write). */
function readActivity(db: Db, accent: string): ActivityProps | null {
  const w = getActiveWorkout(db);
  if (!w) return null;
  const plan = planOfWorkout(db, w.id);
  const stats = getStatsMap(db);
  const { previous, machines } = readPrevious(db, w);
  return workoutToActivity(w, getClockOffset(db), accent, undefined, buildGuide(w, plan, previous, stats, machines));
}

/**
 * A button on the activity: "add-set" saves the set it shows and starts the rest timer like a tap in the app (#339).
 * The button carries its own exercise and numbers, because in the background the app's last render may be older than
 * the card. `w` is the workout as stored now. False when there is nothing to do.
 */
export function runActivityButton(target: string, w: Workout, act: ReturnType<typeof useAction>): boolean {
  const tapped = readTarget(target);
  if (!tapped) return false;
  if ("set" in tapped) {
    const { itemId, weight, repetitions, after } = tapped.set;
    if (w.items.find((i) => i.id === itemId)?.sets.length !== after) return false;
    guardWrite(() => {
      act((ctx) => addSet(ctx, itemId, { weight, repetitions, ...(loadDeviceFlag(RESERVE_STORAGE_KEY) && { repsInReserve: USUAL_RESERVE }) }));
      // No rest after the first exercise of a superset pair (#341).
      const ordered = [...w.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout);
      if (startsRestAfterSet(ordered, ordered.findIndex((i) => i.id === itemId))) startRest(w.id);
    });
    return true;
  }
  const exerciseId = tapped.nextExerciseId;
  if (w.items.some((i) => i.exerciseId === exerciseId)) return false;
  guardWrite(() => act((ctx) => addExerciseWithPair(ctx, w.id, exerciseId)));
  return true;
}

/**
 * Mirrors the active DRAFT workout into a Live Activity. Driven by the live database query, so completing,
 * deleting or pulling a completed workout from another device ends it (P1, P8). Mount once (app shell).
 * Android notification: not implemented (docs/PLAN 12.4 design note in the stage report).
 */
export function useLiveActivity(): void {
  const { db } = useDb();
  const { theme } = useTheme();
  const workout = useActiveWorkout();
  const workoutId = workout?.id ?? null;
  const plan = useDbQuery(useCallback((d: Db) => (workoutId ? planOfWorkout(d, workoutId) : null), [workoutId]));
  const stats = useAllStats();
  // Previous sessions only change with this workout's exercises and their machines (same rule as the workout screen).
  const exerciseKey = workout?.items.map((i) => `${i.id}:${i.exerciseId}:${i.gymMachineId ?? ""}:${i.usualRatio ? 1 : 0}`).join(",") ?? "";
  // A machine renamed or the default gym changed mid-workout changes the setups and labels too.
  const gymId = workout?.gymId ?? null;
  const machineKey = useDbQuery(useCallback((d: Db) => machineKeyOf(d, gymId), [gymId]));
  const read = useMemo(
    () => (workout ? readPrevious(db, workout) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, workoutId, exerciseKey, machineKey],
  );
  const units = useWeightUnits();
  const guide = useMemo(
    () => (workout && read ? buildGuide(workout, plan, read.previous, stats, read.machines, read.gymId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `units`: buildGuide reads them from the device
    [workout, plan, read, stats, units],
  );
  const next = useMemo(
    () => workoutToActivity(workout, getClockOffset(db), theme.colors.a1, undefined, guide ?? {}),
    [workout, db, theme.colors.a1, guide],
  );
  const state = useRef<Reconciler>({ sent: null });
  const api = useRef<ActivityApi | null>(null);
  // Buttons on the activity: save the proposed set / add the next plan exercise (app runs them in the background).
  const act = useAction();
  const accent = useRef(theme.colors.a1);
  useEffect(() => {
    accent.current = theme.colors.a1;
  }, [theme.colors.a1]);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { onActivityButton } = require("./activity") as typeof import("./activity");
      const sub = onActivityButton((target) => {
        const w = getActiveWorkout(db);
        if (w) runActivityButton(target, w, act);
        // The app may be in the background (no React render until it is opened): push the new content now.
        api.current ??= iosApi();
        reconcile(state.current, readActivity(db, accent.current), api.current);
      });
      return () => sub.remove();
    } catch (e) {
      console.warn("Live Activity:", e);
    }
  }, [act, db]);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    try {
      api.current ??= iosApi();
      reconcile(state.current, next, api.current);
    } catch (e) {
      console.warn("Live Activity:", e); // never break the app over a decoration
    }
  }, [next]);
  // Leaving the signed-in shell (logout) removes the activity.
  useEffect(
    () => () => {
      try {
        if (Platform.OS === "ios") reconcile(state.current, null, (api.current ??= iosApi()));
      } catch {}
    },
    [],
  );
}
