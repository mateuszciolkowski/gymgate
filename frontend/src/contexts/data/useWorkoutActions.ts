import { PLAN_GONE } from "@/utils/planGone";
import { useCallback, useMemo } from "react";
import { saveStartPlan } from "@/utils/workoutPlanSnapshot";
import { localStore } from "@/utils/localStore";
import { serverErrorText } from "@/utils/serverMessages";
import type { Workout } from "@/types";
import type { Gym } from "@/utils/gyms";
import { newTempId } from "@/utils/tempId";
import { showToast } from "@/utils/toast";
import { hasPendingWorkoutMutationsNow } from "@/utils/syncManager";
import { WorkoutNotFoundError } from "./types";
import type { DataStore } from "./useDataStore";

/** Workout actions: CRUD, completion, refresh, and skipping plan exercises. */
export function useWorkoutActions(store: DataStore) {
  const {
    user,
    workoutsRef,
    setWorkouts,
    setActiveWorkoutId,
    getRealId,
    applyWorkoutUpdate,
    sendChange,
    purgeLocalWorkout,
    invalidateProgressionCache,
    refreshStatsData,
    refreshWorkout,
    fetchAllFromServer,
    createWorkoutInFlightRef,
    idMappingRef,
    plansRef,
  } = store;

  const createWorkout = useCallback(
    async (input: {
      workoutName?: string;
      gymName?: string;
      gymId?: string | null;
      workoutDate?: string;
      workoutPlanId?: string;
    }) => {
      // If a creation is already in flight, return the same promise (dedup a double submit).
      if (createWorkoutInFlightRef.current) {
        return createWorkoutInFlightRef.current;
      }

      const run = async (): Promise<Workout> => {
        // Every way of starting a workout (form, plan card) gets the default gym unless the caller decided.
        const defaultGym =
          input.gymId === undefined && !input.gymName && user?.defaultGymId
            ? await localStore.get<Gym>("gyms", user.defaultGymId).catch(() => null)
            : null;
        // Said now, not when the queue is sent: a later change of the plan must not touch this workout (ADR 125).
        const plan = input.workoutPlanId ? plansRef.current.find((p) => p.id === input.workoutPlanId) : undefined;
        const data = {
          ...input,
          ...(defaultGym && { gymId: defaultGym.id, gymName: defaultGym.name }),
          ...(plan && { outsideGoal: plan.outsideGoal ?? false }),
        };
        // Sent as `clientId`: if the request reached the server but the answer
        // was lost, sending it again gives the same workout, not a second one.
        const tempWorkoutId = newTempId("workout");
        const nowIso = new Date().toISOString();
        const tempWorkout: Workout = {
          id: tempWorkoutId,
          userId: user?.id || "offline-user",
          workoutDate: data.workoutDate || nowIso,
          status: "DRAFT",
          workoutName: data.workoutName || null,
          gymName: data.gymName || null,
          gymId: data.gymId ?? null,
          location: null,
          workoutNotes: null,
          workoutPlanId: data.workoutPlanId ?? null,
          outsideGoal: data.outsideGoal ?? false,
          skippedPlanExerciseIds: [],
          items: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const show = (workout: Workout) => {
          saveStartPlan(workout, plansRef.current);
          // A sync that ended meanwhile may already show the workout from the device.
          const others = (list: Workout[]) => list.filter((w) => w.id !== tempWorkoutId && w.id !== workout.id);
          // The ref too: the plan's exercises are added before the next render (ADR 076).
          workoutsRef.current = [workout, ...others(workoutsRef.current)];
          setWorkouts((prev) => [workout, ...others(prev)]);
          setActiveWorkoutId(workout.id);
        };

        const activeBefore = await localStore.getActiveWorkoutId().catch(() => null);
        const answer = await sendChange(
          {
            type: "create",
            entity: "workout",
            endpoint: "/api/workouts",
            method: "POST",
            data: {
              ...data,
              startedAt: nowIso, // the timer keeps counting from here after the sync
              clientTempId: tempWorkoutId,
            },
          },
          { workout: tempWorkout, activeWorkoutId: tempWorkoutId },
        );

        if (!answer) {
          show(tempWorkout);
          return tempWorkout;
        }
        if (!answer.ok) {
          await localStore.saveChange([], { removeWorkoutId: tempWorkoutId, activeWorkoutId: activeBefore });
          setWorkouts((prev) => prev.filter((w) => w.id !== tempWorkoutId));
          setActiveWorkoutId((current) => (current === tempWorkoutId ? activeBefore : current));
          if (answer.status === 404) {
            // Plan ID may be stale — refresh plans and surface a clear message
            fetchAllFromServer().catch(() => {});
            throw new Error(PLAN_GONE);
          }
          throw new Error("Nie udało się utworzyć treningu");
        }

        const newWorkout: Workout = answer.body.data;
        idMappingRef.current.set(tempWorkoutId, newWorkout.id);
        show(newWorkout);
        await localStore.saveChange([], { workout: newWorkout, removeWorkoutId: tempWorkoutId, activeWorkoutId: newWorkout.id });
        return newWorkout;
      };

      const promise = run();
      createWorkoutInFlightRef.current = promise;
      try {
        return await promise;
      } finally {
        createWorkoutInFlightRef.current = null;
      }
    },
    [
      createWorkoutInFlightRef,
      fetchAllFromServer,
      idMappingRef,
      plansRef,
      sendChange,
      setActiveWorkoutId,
      setWorkouts,
      user?.id,
      user?.defaultGymId,
      workoutsRef,
    ],
  );

  const updateWorkout = useCallback(
    async (id: string, data: Record<string, unknown>) => {
      const realWorkoutId = getRealId(id);
      // The open screen may still hold the temp id of a workout started offline.
      const isThis = (other: string | null) => other === id || other === realWorkoutId;

      const completes = data.status === "COMPLETED";
      const change = (w: Workout) => ({ ...w, ...data, updatedAt: new Date().toISOString() }) as Workout;
      const before = workoutsRef.current.find((w) => isThis(w.id)) ?? null;
      const activeBefore = completes ? await localStore.getActiveWorkoutId().catch(() => null) : null;

      const answer = await sendChange(
        {
          type: "update",
          entity: "workout",
          workoutId: realWorkoutId,
          endpoint: "/api/workouts/" + realWorkoutId,
          method: "PATCH",
          data,
        },
        { workout: before && change(before), ...(completes && isThis(activeBefore) ? { activeWorkoutId: null } : {}) },
      );

      if (answer && !answer.ok) {
        if (answer.status === 404) {
          await purgeLocalWorkout(realWorkoutId);
          showToast("Tego treningu już nie ma. Zniknął też z tego urządzenia.");
          throw new WorkoutNotFoundError(`Workout ${realWorkoutId} no longer exists`);
        }
        // The device goes back to what the screen shows, with everything added to the workout meanwhile.
        if (before) {
          const undo = Object.fromEntries(Object.keys(data).map((key) => [key, before[key as keyof Workout]]));
          const restored = applyWorkoutUpdate(before.id, (w) => ({ ...w, ...undo }) as Workout);
          await localStore.saveChange([], { workout: restored, ...(completes ? { activeWorkoutId: activeBefore } : {}) });
        }
        throw new Error(serverErrorText(answer.body, "Nie udało się zapisać treningu"));
      }

      // A change made while this one was being sent is not in the server's answer yet: keep the device's copy then.
      const serverCopy: Workout | undefined = answer?.body?.data;
      const changedMeanwhile = !serverCopy || (await hasPendingWorkoutMutationsNow(realWorkoutId));
      const saved = applyWorkoutUpdate(before?.id ?? id, (w) => (changedMeanwhile ? change(w) : serverCopy));
      if (saved) await localStore.put("workouts", saved);
      if (completes) setActiveWorkoutId((current) => (isThis(current) ? null : current));
    },
    [applyWorkoutUpdate, getRealId, purgeLocalWorkout, sendChange, setActiveWorkoutId, workoutsRef],
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      const realWorkoutId = getRealId(id);
      // A workout the server has not numbered yet: its create stays in the queue (the POST may have reached the server
      // with the answer lost) and the delete goes behind it, or a zombie workout would be left there.
      const answer = await sendChange({
        type: "delete",
        entity: "workout",
        workoutId: realWorkoutId,
        endpoint: "/api/workouts/" + realWorkoutId,
        method: "DELETE",
      });
      if (answer?.status === 404) {
        await purgeLocalWorkout(realWorkoutId);
        return;
      }
      if (answer && !answer.ok) throw new Error("Nie udało się usunąć treningu");

      setWorkouts((prev) => prev.filter((w) => w.id !== id && w.id !== realWorkoutId));
      await localStore.delete("workouts", id);
      if (realWorkoutId !== id) await localStore.delete("workouts", realWorkoutId);

      setActiveWorkoutId((current) => (current === id || current === realWorkoutId ? null : current));
      const storedActiveWorkoutId = await localStore.getActiveWorkoutId();
      if (storedActiveWorkoutId === id || storedActiveWorkoutId === realWorkoutId) {
        await localStore.setActiveWorkoutId(null);
      }

      if (answer) {
        await refreshStatsData();
        await invalidateProgressionCache();
      }
    },
    [
      getRealId,
      invalidateProgressionCache,
      purgeLocalWorkout,
      refreshStatsData,
      sendChange,
      setActiveWorkoutId,
      setWorkouts,
    ],
  );

  // Falls back to the id mapping: once an offline-created workout is synced
  // its temp id is replaced by the server id, but callers (e.g. the open
  // workout screen) may still hold the temp id.
  const getWorkout = useCallback(
    (id: string) =>
      workoutsRef.current.find((w) => w.id === id) ??
      workoutsRef.current.find((w) => w.id === getRealId(id)),
    [getRealId, workoutsRef],
  );

  const completeWorkout = useCallback(
    async (id: string, durationSeconds?: number) => {
      await updateWorkout(id, {
        status: "COMPLETED",
        ...(durationSeconds !== undefined && { durationSeconds }),
      });
      await refreshStatsData();
      await invalidateProgressionCache();
    },
    [invalidateProgressionCache, refreshStatsData, updateWorkout],
  );

  /** "Wróć do treningu" (ADR 089): the finished workout is the one in progress again. */
  const reopenWorkout = useCallback(
    async (id: string) => {
      await updateWorkout(id, { status: "DRAFT" });
      const realWorkoutId = getRealId(id);
      setActiveWorkoutId(realWorkoutId);
      await localStore.setActiveWorkoutId(realWorkoutId);
      await refreshStatsData();
      await invalidateProgressionCache();
    },
    [getRealId, invalidateProgressionCache, refreshStatsData, setActiveWorkoutId, updateWorkout],
  );

  const skipPlanExercise = useCallback(
    async (workoutId: string, exerciseId: string) => {
      const realWorkoutId = getRealId(workoutId);

      const previousWorkout = workoutsRef.current.find((w) => w.id === workoutId) ?? null;
      const alreadySkipped = (previousWorkout?.skippedPlanExerciseIds ?? []).includes(
        exerciseId,
      );

      const updatedWorkout =
        previousWorkout && !alreadySkipped
          ? applyWorkoutUpdate(workoutId, (w) => ({
              ...w,
              skippedPlanExerciseIds: [...(w.skippedPlanExerciseIds ?? []), exerciseId],
            }))
          : null;

      const answer = await sendChange(
        {
          type: "update",
          entity: "workout",
          workoutId: realWorkoutId,
          endpoint: `/api/workouts/${realWorkoutId}/skip-plan-exercise`,
          method: "POST",
          data: { exerciseId },
        },
        { workout: updatedWorkout },
      );
      if (answer && !answer.ok) {
        // Cofamy WYŁĄCZNIE to, co dodała ta operacja (jedno exerciseId).
        // Przywrócenie całego snapshotu `previousWorkout` skasowałoby
        // zmiany zrobione w międzyczasie (np. równolegle pominięte inne
        // ćwiczenie albo dodaną serię) — starszy rollback nigdy nie może
        // nadpisać nowszych danych użytkownika.
        if (previousWorkout && !alreadySkipped) {
          const rolledBackWorkout = applyWorkoutUpdate(workoutId, (w) => ({
            ...w,
            skippedPlanExerciseIds: (w.skippedPlanExerciseIds ?? []).filter(
              (skippedId) => skippedId !== exerciseId,
            ),
          }));
          if (rolledBackWorkout) {
            await localStore.put("workouts", rolledBackWorkout);
          }
        }
      }
    },
    [applyWorkoutUpdate, getRealId, sendChange, workoutsRef],
  );

  return useMemo(
    () => ({
      createWorkout,
      updateWorkout,
      deleteWorkout,
      getWorkout,
      refreshWorkout,
      completeWorkout,
      reopenWorkout,
      skipPlanExercise,
    }),
    [
      createWorkout,
      updateWorkout,
      deleteWorkout,
      getWorkout,
      refreshWorkout,
      completeWorkout,
      reopenWorkout,
      skipPlanExercise,
    ],
  );
}
