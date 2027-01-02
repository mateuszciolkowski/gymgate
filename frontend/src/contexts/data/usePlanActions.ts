import { PlanChangedError, samePlan } from "@/utils/planChanged";
import { PLAN_GONE } from "@/utils/planGone";
import { useCallback, useMemo } from "react";
import { localStore } from "@/utils/localStore";
import { authFetch, getAuthHeaders } from "@/utils/auth";
import { API_BASE } from "@/config/api";
import { refreshStartPlan } from "@/utils/workoutPlanSnapshot";
import { serverErrorText } from "@/utils/serverMessages";
import type { PlanAudience, WorkoutPlan, WorkoutPlanVersion } from "@/types";
import type { DataStore } from "./useDataStore";

const OFFLINE_MESSAGE = "Brak internetu. Spróbuj, gdy wrócisz online.";

/** Workout plan actions - online-only (no offline queue). */
export function usePlanActions(store: DataStore) {
  const { plansRef, setPlans, fetchAllFromServer } = store;

  const createPlan = useCallback(
    async (data: { name: string; shortName?: string | null; exerciseIds: string[]; isPublic: boolean; isGlobal?: boolean; audience?: PlanAudience; alternatives?: Record<string, string[]>; supersetGroups?: Record<string, string>; programId?: string | null; programName?: string | null; dayName?: string | null; dayOrder?: number | null; dayOptional?: boolean }): Promise<WorkoutPlan> => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const response = await authFetch(`${API_BASE}/api/plans`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(serverErrorText(err, "Nie udało się utworzyć planu"));
      }

      const result = await response.json();
      const newPlan: WorkoutPlan = result.data;

      setPlans((prev) => [newPlan, ...prev]);
      await localStore.put("plans", newPlan);

      return newPlan;
    },
    [setPlans],
  );

  /**
   * `base`: the plan as it was when the edit started (ADR 182). When somebody changed its content since, nothing is saved
   * and PlanChangedError carries the plan as it is now.
   */
  const updatePlan = useCallback(
    async (id: string, data: { name?: string; shortName?: string | null; exerciseIds?: string[]; isPublic?: boolean; isGlobal?: boolean; audience?: PlanAudience; alternatives?: Record<string, string[]>; supersetGroups?: Record<string, string>; programId?: string | null; programName?: string | null; dayName?: string | null; dayOrder?: number | null; dayOptional?: boolean }, base?: WorkoutPlan) => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const send = (expectedUpdatedAt?: string) =>
        authFetch(`${API_BASE}/api/plans/${id}`, {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify({ ...data, ...(expectedUpdatedAt && { expectedUpdatedAt }) }),
        });

      // A new order of the days or a new version moves the time but not the content: then the copy here is the base.
      const here = plansRef.current.find((p) => p.id === id);
      const from = base && here && samePlan(base, here) ? here : base;
      let response = await send(from?.updatedAt);
      if (response.status === 409 && from) {
        const now = await authFetch(`${API_BASE}/api/plans/${id}`).catch(() => null);
        const plan: WorkoutPlan | undefined = now?.ok ? (await now.json()).data : undefined;
        // The same time: the 409 is about something else (the name is taken).
        if (plan && plan.updatedAt !== from.updatedAt) {
          if (!samePlan(from, plan)) {
            setPlans((prev) => prev.map((p) => (p.id === id ? plan : p)));
            await localStore.put("plans", plan);
            throw new PlanChangedError(plan);
          }
          response = await send(plan.updatedAt);
        }
      }

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(serverErrorText(err, "Nie udało się zapisać planu"));
      }

      const result = await response.json();
      const updatedPlan: WorkoutPlan = result.data;

      refreshStartPlan(updatedPlan);
      setPlans((prev) => prev.map((p) => (p.id === id ? updatedPlan : p)));
      await localStore.put("plans", updatedPlan);
    },
    [plansRef, setPlans],
  );

  const deletePlan = useCallback(
    async (id: string) => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const response = await authFetch(`${API_BASE}/api/plans/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Nie udało się usunąć planu");

      setPlans((prev) => prev.filter((p) => p.id !== id));
      await localStore.delete("plans", id);
    },
    [setPlans],
  );

  const duplicatePlan = useCallback(
    async (id: string, name?: string, group?: { programId: string; programName: string }): Promise<WorkoutPlan> => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      // `name` (#402): the user's own name for a copy of a built-in plan; without it "(kopia)".
      // `group` (ADR 065): a day copied with its whole plan joins the copy's new group.
      const body = { ...(name !== undefined && { name }), ...group };
      const response = await authFetch(`${API_BASE}/api/plans/${id}/duplicate`, {
        method: "POST",
        headers: getAuthHeaders(),
        ...(Object.keys(body).length > 0 && { body: JSON.stringify(body) }),
      });

      if (!response.ok) {
        if (response.status === 404) {
          fetchAllFromServer().catch(() => {});
          throw new Error(PLAN_GONE);
        }
        const err = await response.json().catch(() => ({}));
        throw new Error(serverErrorText(err, "Nie udało się skopiować planu"));
      }

      const result = await response.json();
      const newPlan: WorkoutPlan = result.data;

      setPlans((prev) => [newPlan, ...prev]);
      await localStore.put("plans", newPlan);

      return newPlan;
    },
    [fetchAllFromServer, setPlans],
  );

  const favoritePlan = useCallback(
    async (id: string) => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const response = await authFetch(`${API_BASE}/api/plans/${id}/favorite`, {
        method: "POST",
        headers: getAuthHeaders(),
      });

      if (!response.ok) throw new Error("Nie udało się dodać do ulubionych");

      setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, isFavorite: true } : p)));
      const updated = plansRef.current.find((p) => p.id === id);
      if (updated) await localStore.put("plans", { ...updated, isFavorite: true });
    },
    [plansRef, setPlans],
  );

  const unfavoritePlan = useCallback(
    async (id: string) => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const response = await authFetch(`${API_BASE}/api/plans/${id}/favorite`, {
        method: "DELETE",
      });

      if (!response.ok && response.status !== 204) throw new Error("Nie udało się usunąć z ulubionych");

      setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, isFavorite: false } : p)));
      const updated = plansRef.current.find((p) => p.id === id);
      if (updated) await localStore.put("plans", { ...updated, isFavorite: false });
    },
    [plansRef, setPlans],
  );

  /** "Utwórz nową wersję" (ADR 046): the server raises currentVersion; the plan in the store follows. */
  const createPlanVersion = useCallback(
    async (id: string): Promise<WorkoutPlan> => {
      if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

      const response = await authFetch(`${API_BASE}/api/plans/${id}/versions`, {
        method: "POST",
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(serverErrorText(err, "Nie udało się utworzyć nowej wersji"));
      }

      const result = await response.json();
      const plan: WorkoutPlan = result.data;
      setPlans((prev) => prev.map((p) => (p.id === id ? plan : p)));
      await localStore.put("plans", plan);
      return plan;
    },
    [setPlans],
  );

  // Read-only, not cached: history is fetched on demand when the user opens it.
  const getPlanHistory = useCallback(async (id: string): Promise<WorkoutPlanVersion[]> => {
    if (!navigator.onLine) throw new Error(OFFLINE_MESSAGE);

    const response = await authFetch(`${API_BASE}/api/plans/${id}/history`);
    if (!response.ok) throw new Error("Nie udało się pobrać historii planu");

    const result = await response.json();
    return result.data;
  }, []);

  return useMemo(
    () => ({
      createPlan,
      updatePlan,
      deletePlan,
      duplicatePlan,
      favoritePlan,
      unfavoritePlan,
      createPlanVersion,
      getPlanHistory,
    }),
    [createPlan, updatePlan, deletePlan, duplicatePlan, favoritePlan, unfavoritePlan, createPlanVersion, getPlanHistory],
  );
}
