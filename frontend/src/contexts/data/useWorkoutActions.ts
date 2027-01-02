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
    queueSyncOperations,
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
        const data = defaultGym ? { ...input, gymId: defaultGym.id, gymName: defaultGym.name } : input;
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
          skippedPlanExerciseIds: [],
          items: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const activeBefore = localStore.getActiveWorkoutId().catch(() => null);

        // The screen first (ADR 124): the tap must not wait for the server. The ref too: the plan's exercises are added
        // before the next render (ADR 076).
        saveStartPlan(tempWorkout, plansRef.current);
        workoutsRef.current = [tempWorkout, ...workoutsRef.current];
        setWorkouts((prev) => [tempWorkout, ...prev]);
        setActiveWorkoutId(tempWorkoutId);
        void send(data, tempWorkout, activeBefore).catch((error) => {
          // Neither saved on the device nor sent: it stays on the screen, but the user must know.
          console.error("[DataProvider] Failed to save a new workout:", error);
          showToast("Nie udało się zapisać treningu");
        });
        return tempWorkout;
      };

      /** In the background: the workout gets its server id, whatever was added to it meanwhile waits in the queue. */
      const send = async (data: typeof input, tempWorkout: Workout, activeBefore: Promise<string | null>) => {
        const tempWorkoutId = tempWorkout.id;
        const change = {
          type: "create" as const,
          entity: "workout" as const,
          endpoint: "/api/workouts",
          method: "POST",
          data: {
            ...data,
            startedAt: tempWorkout.createdAt, // the timer keeps counting from here after the sync
            clientTempId: tempWorkoutId,
          },
        };
        const answer = await sendChange(change, { workout: tempWorkout, activeWorkoutId: tempWorkoutId });
        if (!answer) return;

        const current = workoutsRef.current.find((w) => w.id === tempWorkoutId);
        if (!answer.ok) {
          const planGone = answer.status === 404;
          if (planGone) fetchAllFromServer().catch(() => {}); // the plan list on this device is old
          if (current?.items.length) {
            // The user is training already: nothing entered may be lost. Without the plan the server takes it.
            const kept = planGone ? applyWorkoutUpdate(tempWorkoutId, (w) => ({ ...w, workoutPlanId: null })) : current;
            if (kept) await localStore.put("workouts", kept);
            await queueSyncOperations([{ ...change, data: { ...change.data, ...(planGone && { workoutPlanId: undefined }) } }]);
            return;
          }
          await purgeLocalWorkout(tempWorkoutId);
          const previous = await activeBefore;
          if (previous) {
            setActiveWorkoutId(previous);
            await localStore.setActiveWorkoutId(previous);
          }
          showToast(planGone ? PLAN_GONE : "Nie udało się utworzyć treningu");
          return;
        }

        const created: Workout = answer.body.data;
        idMappingRef.current.set(tempWorkoutId, created.id);
        if (!current) return; // a sync that ended meanwhile already shows it under the server's id
        // The server does not know yet what changed on this device since the tap.
        const changed = Object.fromEntries(Object.entries(current).filter(([key, value]) => value !== tempWorkout[key as keyof Workout]));
        const workout = applyWorkoutUpdate(tempWorkoutId, () => ({ ...created, ...changed, id: created.id }))!;
        setActiveWorkoutId((active) => (active === tempWorkoutId ? created.id : active));
        await localStore.saveChange([], {
          workout,
          removeWorkoutId: tempWorkoutId,
          ...(workout.status === "COMPLETED" ? {} : { activeWorkoutId: created.id }),
        });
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
      applyWorkoutUpdate,
      createWorkoutInFlightRef,
      fetchAllFromServer,
      idMappingRef,
      plansRef,
      purgeLocalWorkout,
      queueSyncOperations,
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
      // Stored as the workout's start, as on the server.
      const { startedAt, ...rest } = data;
      const fields = startedAt ? { ...rest, createdAt: startedAt } : rest;
      const change = (w: Workout) => ({ ...w, ...fields, updatedAt: new Date().toISOString() }) as Workout;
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
          const undo = Object.fromEntries(Object.keys(fields).map((key) => [key, before[key as keyof Workout]]));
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

  /** Two more requests: in the background, nobody waits for them on the screen. */
  const refreshStatsLater = useCallback(() => {
    void refreshStatsData().then(() => invalidateProgressionCache());
  }, [invalidateProgressionCache, refreshStatsData]);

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

      if (answer) refreshStatsLater();
    },
    [
      getRealId,
      purgeLocalWorkout,
      refreshStatsLater,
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
      refreshStatsLater();
    },
    [refreshStatsLater, updateWorkout],
  );

  /** "Wróć do treningu" (ADR 089): the finished workout is the one in progress again. */
  const reopenWorkout = useCallback(
    async (id: string) => {
      await updateWorkout(id, { status: "DRAFT" });
      const realWorkoutId = getRealId(id);
      setActiveWorkoutId(realWorkoutId);
      await localStore.setActiveWorkoutId(realWorkoutId);
      refreshStatsLater();
    },
    [getRealId, refreshStatsLater, setActiveWorkoutId, updateWorkout],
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
