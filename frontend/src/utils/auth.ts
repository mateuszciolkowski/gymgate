import { trackWorkoutRequest } from "./localStore";

/** The account is a coach: the menu shows "Podopieczni". Ends with the session. */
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

/** After the headers came the body may still hang; a longer limit, because the list of workouts is big on a weak link. */
export const BODY_TIMEOUT_MS = 60_000;

/**
 * Thrown when something else than our API answered: a Wi-Fi login page, a proxy, the hosting's own 404 or 502 page.
 * The API answers only in JSON. Extends TypeError, so callers treat it as no connection and keep the change.
 */
export class ForeignResponseError extends TypeError {
  readonly status: number;

  constructor(url: string, status: number) {
    super(`Not an answer of the API (${status}): ${url}`);
    this.status = status;
    this.name = "ForeignResponseError";
  }
}

async function isForeign(response: Response): Promise<boolean> {
  const type = response.headers?.get("content-type");
  if (!type || type.includes("json")) return false;
  return response.clone().json().then(() => false, () => true);
}

export async function authFetch(url: string, options: RequestInit = {}) {
  const token = localStorage.getItem("gymgate_token");

  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  options.signal?.addEventListener("abort", () => controller.abort(), { once: true });

  const sendsWorkoutChange = (options.method ?? "GET") !== "GET" && url.includes("/api/workouts");
  const requestOver = sendsWorkoutChange ? trackWorkoutRequest() : null;

  let response: Response;
  let foreign: boolean;
  try {
    response = await fetch(url, {
      ...options,
      signal: controller.signal,
      // Always asks the server, but an unchanged answer (304) is not downloaded again (#473).
      cache: options.cache ?? "no-cache",
      headers: {
        ...options.headers,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
    foreign = await isForeign(response);
  } catch (error) {
    if (timedOut) throw new RequestTimeoutError(url);
    throw error;
  } finally {
    requestOver?.();
    window.clearTimeout(timer);
  }

  if (foreign) {
    controller.abort();
    throw new ForeignResponseError(url, response.status);
  }
  if (response.body) {
    // Without this a body that never ends would hold the sync, and with it the whole queue, until the app restarts.
    const bodyTimer = window.setTimeout(() => controller.abort(), BODY_TIMEOUT_MS);
    void response
      .clone()
      .arrayBuffer()
      .catch(() => {})
      .finally(() => window.clearTimeout(bodyTimer));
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
