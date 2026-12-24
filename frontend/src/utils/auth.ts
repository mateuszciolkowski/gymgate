import { localStore } from "./localStore";

/** Remembered answer "this account is a coach" (features/coach); it goes away with the session. */
export const IS_COACH_KEY = "gymgate_is_coach";

export function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("gymgate_token");
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

// On a weak mobile connection (e.g. iPhone on LTE with 1 bar) fetch can hang for
// minutes without ever rejecting, so optimistic callers never reach their
// offline fallback. Abort after a timeout and surface it as a network error.
export const FETCH_TIMEOUT_MS = 15_000;

/** Thrown when a request exceeds the timeout. Extends TypeError so existing offline checks treat it as a network failure. */
export class RequestTimeoutError extends TypeError {
  constructor(url: string) {
    super(`Request timed out: ${url}`);
    this.name = "RequestTimeoutError";
  }
}

const changesWorkout = (url: string, method = "GET") => method !== "GET" && /\/api\/workouts(\/|$)/.test(url);

export function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const send = () => sendRequest(url, options);
  return changesWorkout(url, options.method) ? localStore.trackWorkoutWrite(send) : send();
}

async function sendRequest(url: string, options: RequestInit) {
  const token = localStorage.getItem("gymgate_token");

  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  options.signal?.addEventListener("abort", () => controller.abort(), { once: true });

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      signal: controller.signal,
      cache: options.cache ?? "no-store",
      headers: {
        ...options.headers,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
  } catch (error) {
    if (timedOut) throw new RequestTimeoutError(url);
    throw error;
  } finally {
    window.clearTimeout(timer);
  }

  if (token && (await isSessionRejected(response))) {
    localStorage.removeItem("gymgate_token");
    localStorage.removeItem(IS_COACH_KEY);
    window.location.reload();
    throw new Error("Sesja wygasła. Zaloguj się ponownie.");
  }

  return response;
}

/**
 * True only when OUR API rejected the token: a 401 carrying the API's JSON
 * error shape (`{ success: false, ... }`). A captive Wi-Fi portal or a proxy
 * can answer 401/403 or an HTML page - that must never end the session.
 */
export async function isSessionRejected(response: Response): Promise<boolean> {
  if (response.status !== 401) return false;
  try {
    const body: unknown = await response.clone().json();
    return (
      !!body &&
      typeof body === "object" &&
      (body as { success?: unknown }).success === false
    );
  } catch {
    return false;
  }
}
