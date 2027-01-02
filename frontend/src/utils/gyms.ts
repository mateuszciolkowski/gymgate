import { useEffect, useState } from "react";
import { API_BASE } from "@/config/api";
import { apiRequest, OfflineError } from "./account";
import type { GymLike } from "./gymSearch";
import { localStore } from "./localStore";
import { syncManager } from "./syncManager";

/** Gyms of the account (#249, ADR 018): visible to everyone, or private to the user. Kept in IndexedDB for offline use. */
export interface Gym extends GymLike {
  creatorUserId?: string | null;
}

/** The gym of a workout; `gymId` is null for none and for names typed before gyms existed. */
export interface GymChoice {
  gymId: string | null;
  gymName: string;
}

const URL = `${API_BASE}/api/gyms`;
const changed = new EventTarget();

/**
 * Replaces the local list with the server's, keeping gyms added offline that are still in the queue. Returns
 * whether it got the list.
 */
export async function refreshGyms(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const server = await apiRequest<Gym[]>(URL, "GET");
    const known = new Set(server.map((g) => g.id));
    const waiting = (await localStore.getPendingSyncOperations()).filter((op) => op.entity === "gym").map((op) => op.data as Gym);
    await localStore.replaceAll("gyms", [...server, ...waiting.filter((g) => !known.has(g.id))]);
    changed.dispatchEvent(new Event("change"));
    return true;
  } catch (error) {
    console.error("[Gyms] Failed to refresh:", error);
    return false;
  }
}

/** The catalogue is ~1.6k rows and changes rarely; a gym the user adds goes in at once through addGym. */
export const GYMS_REFRESH_TTL_MS = 12 * 60 * 60 * 1000;
let lastGymsRefreshAt = Number.NEGATIVE_INFINITY;

/** refreshGyms on the first call after the app starts, then at most once per GYMS_REFRESH_TTL_MS; a failure retries next call. */
export async function refreshGymsIfStale(now = Date.now()): Promise<void> {
  if (now - lastGymsRefreshAt < GYMS_REFRESH_TTL_MS) return;
  lastGymsRefreshAt = now;
  if (!(await refreshGyms())) lastGymsRefreshAt = Number.NEGATIVE_INFINITY;
}

/** Adds a gym; the id is made here, so a retry never creates a second one and it can be used at once offline. */
export async function addGym(input: { name: string; street?: string; city?: string; latitude?: number | null; longitude?: number | null; website?: string; isGlobal?: boolean }): Promise<Gym> {
  const data = { id: crypto.randomUUID(), ...input };
  let gym: Gym = data;
  try {
    gym = await apiRequest<Gym>(URL, "POST", data);
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    await syncManager.queueOperation({ type: "create", entity: "gym", endpoint: "/api/gyms", method: "POST", data });
  }
  await localStore.put("gyms", gym);
  changed.dispatchEvent(new Event("change"));
  return gym;
}

/** A change of an own gym, or of a shared one in the panel (ADR 110); online only. */
export async function saveGym(id: string, data: { name: string; street: string; city: string; latitude?: number | null; longitude?: number | null; website?: string }): Promise<void> {
  await localStore.put("gyms", await apiRequest<Gym>(`${URL}/${id}`, "PATCH", data));
  changed.dispatchEvent(new Event("change"));
}

export async function deleteGym(id: string): Promise<void> {
  await apiRequest<unknown>(`${URL}/${id}`, "DELETE");
  await localStore.delete("gyms", id);
  changed.dispatchEvent(new Event("change"));
}

/**
 * Before a direct REST call that links `gymId` (start or edit a workout, set the default gym): a gym added offline may
 * still wait in the queue right after the network comes back, and the server would then drop the link. Sending the
 * queue first keeps it; offline the caller queues anyway, so this does nothing.
 */
export async function sendQueuedGym(gymId: string | null | undefined): Promise<void> {
  if (!gymId || !navigator.onLine) return;
  const ops = await localStore.getPendingSyncOperations();
  if (ops.some((op) => op.entity === "gym" && (op.data as { id?: string } | undefined)?.id === gymId)) await syncManager.syncNow();
}

export function useGyms(): Gym[] {
  const [gyms, setGyms] = useState<Gym[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void localStore
        .getAll<Gym>("gyms")
        .then((rows) => alive && setGyms(rows))
        .catch((error) => console.error("[Gyms] Failed to load:", error));
    load();
    changed.addEventListener("change", load);
    return () => {
      alive = false;
      changed.removeEventListener("change", load);
    };
  }, []);
  return gyms;
}

/** Gyms of the latest workouts, newest first, for the empty search. */
export function recentGymIds(workouts: ReadonlyArray<{ gymId?: string | null; workoutDate: string }>): string[] {
  const sorted = [...workouts].sort((a, b) => b.workoutDate.localeCompare(a.workoutDate));
  return [...new Set(sorted.flatMap((w) => w.gymId ?? []))].slice(0, 5);
}
