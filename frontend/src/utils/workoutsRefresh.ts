import { API_BASE } from "@/config/api";
import { authFetch, getAuthHeaders } from "./auth";
import { localStore } from "./localStore";
import { viewedUserId } from "./viewAs";

/** A workout as the server sent it; `serverVersion` goes away with the first change made here (`localStore`). */
interface StoredWorkout {
  id: string;
  serverVersion?: string;
}

async function changedOnly<T extends StoredWorkout>(signal?: AbortSignal): Promise<T[] | null> {
  const stored = await localStore.getAll<T>("workouts");
  const known = Object.fromEntries(stored.flatMap((w) => (w.serverVersion ? [[w.id, w.serverVersion]] : [])));
  const res = await authFetch(`${API_BASE}/api/sync/workouts`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ known }), signal });
  const data: { ids?: string[]; changed?: T[] } | undefined = res.ok ? (await res.json()).data : undefined;
  if (!data?.ids || !data.changed) return null;
  const byId = new Map([...stored.filter((w) => w.id in known), ...data.changed].map((w) => [w.id, w]));
  const all = data.ids.map((id) => byId.get(id));
  return all.every((w) => w !== undefined) ? (all as T[]) : null;
}

/**
 * All workouts of the account, newest first, downloading only those that differ from this device's copy (ADR 150).
 * The whole list when that is not possible: an older server, or an admin looking at a person (reads only). Null = no answer.
 */
export async function refreshedWorkouts<T extends StoredWorkout>(signal?: AbortSignal): Promise<T[] | null> {
  const changed = viewedUserId ? null : await changedOnly<T>(signal).catch(() => null);
  if (changed) return changed;
  const res = await authFetch(`${API_BASE}/api/workouts`, { signal }).catch(() => null);
  return res?.ok ? ((await res.json()).data ?? []) : null;
}
