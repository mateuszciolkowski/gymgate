import { useEffect, useState } from "react";
import { API_BASE } from "@/config/api";
import { apiRequest, ApiResponseError, OfflineError } from "./account";
import { loadGymPhoto } from "./gymPhoto";
import { sendQueuedGym } from "./gyms";
import { localStore, type SyncOperation } from "./localStore";
import { defaultReady, readyMachines, stationOf, type ReadyMachine, type StationExercise } from "./myMachines";
import { loadDeviceFlag, saveDeviceFlag } from "./progressionStore";
import { syncManager } from "./syncManager";

/** A named machine of one gym, private to the user (#304): "Brama wąska", "Brama szeroka". Kept in IndexedDB. */
export interface GymMachine {
  id: string;
  userId?: string;
  gymId: string;
  name: string;
  /** The machine of the items without `gymMachineId`: the row only gives it a name and a photo (ADR 165). */
  ordinary?: boolean;
  /** `stationOf` and the exercises the user picked (`myMachines.ts`). */
  station?: string | null;
  exerciseIds?: string[];
  /** Small photo for lists, JPEG in base64; the full one is read on demand (`machinePhoto.ts`). */
  thumb?: string | null;
  /** Who made it (ADR 169). */
  brand?: string | null;
  /** The ready machine it was picked from (ADR 167). */
  sharedId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

const ENDPOINT = "/api/gym-machines";
const URL = `${API_BASE}${ENDPOINT}`;
const changed = new EventTarget();
const notify = () => changed.dispatchEvent(new Event("change"));

/** Trimmed, 1-40 chars (backend gymMachine.schema.ts, app repositories/gymMachines.ts). */
function machineName(raw: string): string {
  const name = raw.trim();
  if (!name) throw new Error("Nazwa jest wymagana");
  if (name.length > 40) throw new Error("Nazwa może mieć najwyżej 40 znaków");
  return name;
}

/** Calls the API; offline it queues the same request under entity "gymMachine" and resolves to null. */
async function sendOrQueue<T>(type: SyncOperation["type"], method: "POST" | "PATCH" | "DELETE", endpoint: string, data?: object): Promise<T | null> {
  try {
    return await apiRequest<T>(`${API_BASE}${endpoint}`, method, data);
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    await syncManager.queueOperation({ type, entity: "gymMachine", endpoint, method, data });
    return null;
  }
}

/** Machine id -> its gym id (input of utils/machineRatio.ts). */
export function machineGymMap(machines: ReadonlyArray<GymMachine>): Record<string, string> {
  return Object.fromEntries(machines.map((m) => [m.id, m.gymId]));
}

/**
 * Replaces the local list with the server's, then replays the changes still waiting in the queue (creates, renames,
 * deletes) so a refresh never undoes them. Returns whether it got the list.
 */
export async function refreshGymMachines(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const rows = new Map((await apiRequest<GymMachine[]>(`${URL}?ordinary=1`, "GET")).map((m) => [m.id, m]));
    for (const op of await localStore.getPendingSyncOperations()) {
      if (op.entity !== "gymMachine") continue;
      const id = op.method === "POST" ? (op.data as GymMachine).id : op.endpoint.split("/").pop()!;
      const row = rows.get(id);
      if (op.method === "POST" && !row) rows.set(id, op.data as GymMachine);
      if (op.method === "PATCH" && row) rows.set(id, { ...row, ...(op.data as Partial<GymMachine>) });
      if (op.method === "DELETE") rows.delete(id);
    }
    await localStore.replaceAll("gymMachines", [...rows.values()]);
    notify();
    return true;
  } catch (error) {
    console.error("[GymMachines] Failed to refresh:", error);
    return false;
  }
}

/** Adds a machine; the id is made here, so a retry never creates a second one and it can be used at once offline. */
export async function addGymMachine({ thumb, ...input }: Pick<GymMachine, "gymId" | "name" | "ordinary" | "station" | "exerciseIds" | "brand" | "sharedId" | "thumb">): Promise<GymMachine> {
  const data = { ...input, id: crypto.randomUUID(), name: machineName(input.name) };
  // The gym may itself still wait in the queue; the server would refuse the machine without it.
  await sendQueuedGym(data.gymId).catch(() => {});
  const machine = (await sendOrQueue<GymMachine>("create", "POST", ENDPOINT, data)) ?? { ...data, thumb };
  await localStore.put("gymMachines", machine);
  notify();
  return machine;
}

/** A new name, other exercises it is used for, or a ready machine picked for it (`thumb`: its photo, only for this device). */
export async function updateGymMachine(id: string, { thumb, ...change }: Partial<Pick<GymMachine, "name" | "exerciseIds" | "brand" | "sharedId" | "thumb">>): Promise<void> {
  const data = { ...change, ...(change.name !== undefined && { name: machineName(change.name) }) };
  // A machine added offline may still wait in the queue; the server would answer 404 without it.
  await sendQueuedGymMachine(id).catch(() => {});
  const current = await localStore.get<GymMachine>("gymMachines", id);
  const saved = await sendOrQueue<GymMachine>("update", "PATCH", `${ENDPOINT}/${id}`, data);
  // The server knows whether the photo is the user's own, which no ready one replaces.
  if (current) await localStore.put("gymMachines", { ...current, ...data, thumb: saved ? (saved.thumb ?? null) : (current.thumb ?? thumb ?? null) });
  notify();
}

/** Ready machines for a gym and its chain (ADR 167); online only. */
export const loadReadyMachines = (gymId: string) => apiRequest<ReadyMachine[]>(`${URL}/shared?gymId=${gymId}`, "GET");

const ownKey = (gymId: string, station: string | null) => `ownMachine:${gymId}|${station}`;
/** The user removed the name of the ordinary machine: no ready one takes its place by itself (on this device). */
export const keepUnnamed = (gymId: string, station: string | null) => saveDeviceFlag(ownKey(gymId, station));

const naming = new Map<string, Promise<ReadyMachine[]>>();
/**
 * Gives the unnamed machine at the gym the name and photo of a ready one, without asking (ADR 168); nothing without a network.
 * Resolves to the machines it could be when nobody knows which: the card then mentions them (ADR 169).
 */
export function nameByReady(gymId: string, exercise: StationExercise, trained: boolean): Promise<ReadyMachine[]> {
  const station = stationOf(exercise);
  const key = ownKey(gymId, station);
  if (loadDeviceFlag(key)) return Promise.resolve([]);
  const name = async (): Promise<ReadyMachine[]> => {
    const { here } = readyMachines(await loadReadyMachines(gymId), { gymId, exercises: [exercise], machines: [], gymNames: {} });
    // Another device may have named it already.
    if (here.length === 0 || !(await refreshGymMachines())) return [];
    const machines = await localStore.getAll<GymMachine>("gymMachines");
    // An older photo of this exercise here is the user's own (ADR 105); a ready one would hide it.
    if (trained && (await loadGymPhoto(exercise.id, gymId))) return [];
    const ready = defaultReady(here, { gymId, exercise, machines, trained });
    if (ready) await addGymMachine({ gymId, name: ready.name, ordinary: true, station: ready.station ?? station, exerciseIds: ready.exerciseIds, brand: ready.brand, sharedId: ready.id, thumb: ready.thumb });
    return ready || defaultReady(here, { gymId, exercise, machines, trained: false }) === null ? [] : here;
  };
  const running = naming.get(key) ?? name().catch(() => []).finally(() => naming.delete(key)); // only a help: the exercise works without a name
  naming.set(key, running);
  return running;
}

/** Ready machines of one maker at any gym, for this equipment (ADR 169); online only. */
export const loadBrandMachines = (gymId: string, brand: string, station: string) => apiRequest<ReadyMachine[]>(`${URL}/shared?${new URLSearchParams({ gymId, brand, station })}`, "GET");

/** The full photo of a machine; online only (ADR 105, 165). */
export const loadMachinePhoto = async (id: string) => (await apiRequest<{ image: string } | null>(`${URL}/${id}/photo`, "GET"))?.image ?? null;

/** Saves the photo with its small copy, or removes both with null; needs the network. */
export async function saveMachinePhoto(id: string, photo: { image: string; thumb: string } | null): Promise<void> {
  await sendQueuedGymMachine(id).catch(() => {});
  const { thumb } = await apiRequest<GymMachine>(`${URL}/${id}/photo`, photo ? "PUT" : "DELETE", photo ?? undefined);
  const current = await localStore.get<GymMachine>("gymMachines", id);
  if (current) await localStore.put("gymMachines", { ...current, thumb: thumb ?? null });
  notify();
}

/** Removes a machine like the server does: its workout items stay and lose the link, here in the cached workouts too. */
export async function deleteGymMachine(id: string): Promise<void> {
  // Send a queued create first, or it would bring the deleted machine back with the next sync.
  await sendQueuedGymMachine(id).catch(() => {});
  try {
    await sendOrQueue("delete", "DELETE", `${ENDPOINT}/${id}`);
  } catch (error) {
    if (!(error instanceof ApiResponseError && error.status === 404)) throw error;
  }
  await localStore.delete("gymMachines", id);
  type CachedWorkout = { id: string; items?: Array<{ gymMachineId?: string | null }> };
  for (const workout of await localStore.getAll<CachedWorkout>("workouts")) {
    if (!workout.items?.some((i) => i.gymMachineId === id)) continue;
    const items = workout.items.map((i) => (i.gymMachineId === id ? { ...i, gymMachineId: null } : i));
    await localStore.put("workouts", { ...workout, items });
  }
  notify();
}

/**
 * Before a direct REST call that links `gymMachineId` to an item: a machine added offline may still wait in the queue
 * right after the network comes back, and the server would then store no machine. Sending the queue first keeps it.
 */
export async function sendQueuedGymMachine(gymMachineId: string | null | undefined): Promise<void> {
  if (!gymMachineId || !navigator.onLine) return;
  const ops = await localStore.getPendingSyncOperations();
  if (ops.some((op) => op.entity === "gymMachine" && (op.data as { id?: string } | undefined)?.id === gymMachineId)) await syncManager.syncNow();
}

export function useGymMachines(): GymMachine[] {
  const [machines, setMachines] = useState<GymMachine[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void localStore
        .getAll<GymMachine>("gymMachines")
        .then((rows) => alive && setMachines(rows))
        .catch((error) => console.error("[GymMachines] Failed to load:", error));
    load();
    changed.addEventListener("change", load);
    return () => {
      alive = false;
      changed.removeEventListener("change", load);
    };
  }, []);
  return machines;
}
