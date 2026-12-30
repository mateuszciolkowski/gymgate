import { API_BASE } from "@/config/api";
import { ApiResponseError, apiRequest, OfflineError } from "./account";

/** The link to a finished workout that opens without an account (#661, ADR 156). Contract: backend/src/modules/share/API.md. Online only. */

export const SHARED_PATH = "/trening/";

export interface SharedWorkout {
  firstName: string;
  name: string | null;
  /** "2026-12-30", without the hour. */
  date: string;
  durationSeconds: number | null;
  exercises: { name: string; record: boolean; sets: { weight: number; repetitions: number; durationSeconds: number | null; warmUp: boolean }[] }[];
}

const url = (workoutId: string) => `${API_BASE}/api/shares/workouts/${workoutId}`;
const linkOf = (share: { token: string } | null) => share && `${window.location.origin}${SHARED_PATH}${share.token}`;

export const loadShareLink = async (workoutId: string) => linkOf(await apiRequest<{ token: string } | null>(url(workoutId), "GET"));
export const createShareLink = async (workoutId: string) => linkOf(await apiRequest<{ token: string }>(url(workoutId), "POST"))!;
export const deleteShareLink = (workoutId: string) => apiRequest(url(workoutId), "DELETE");

/** Right after finishing, or offline, the server may not have the workout yet. */
export const shareErrorText = (error: unknown): string =>
  error instanceof ApiResponseError && (error.status === 404 || error.status === 400)
    ? "Ten trening jeszcze się zapisuje. Spróbuj za chwilę."
    : error instanceof Error ? error.message : "Nie udało się. Spróbuj ponownie.";

/** The public page: no account, so no session is sent. Null when the link does not work. */
export async function fetchSharedWorkout(token: string): Promise<SharedWorkout | null> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/shares/${encodeURIComponent(token)}`);
  } catch {
    throw new OfflineError();
  }
  if (response.status === 404) return null;
  const body = (await response.json().catch(() => null)) as { data?: SharedWorkout } | null;
  if (!response.ok || !body?.data) throw new Error("Nie udało się wczytać treningu. Spróbuj ponownie.");
  return body.data;
}
