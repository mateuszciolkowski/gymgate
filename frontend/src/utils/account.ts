import { API_BASE } from "@/config/api";
import { authFetch, ForeignResponseError } from "./auth";
import { serverErrorText } from "./serverMessages";

// Account self-service calls (backend/src/modules/auth/API.md). Plain functions,
// no React: AuthContext and the screens build on them.

const AUTH_URL = `${API_BASE}/api/auth`;
const TOKEN_KEY = "gymgate_token";
const RENEWED_AT_KEY = "gymgate_token_renewed_at";

export const RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const INVALID_LINK_MESSAGE = "Link jest nieprawidłowy lub wygasł";
// The backend refuses e-mail tokens shorter than this with a generic validation error.
const MIN_EMAIL_TOKEN_LENGTH = 20;

/** Reads `?token=` of an e-mail link; "" when it is missing or cannot be valid. */
export function readEmailLinkToken(): string {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  return token.length >= MIN_EMAIL_TOKEN_LENGTH ? token : "";
}

/** Removes the single-use token from the address bar (and from the history entry). */
export function clearEmailLinkToken(): void {
  window.history.replaceState(null, "", window.location.pathname);
}

const SERVER_DOWN = "Serwer jest chwilowo niedostępny. Spróbuj ponownie za chwilę.";

/** No answer from the server (offline, timeout): the request may be retried later. */
export class OfflineError extends Error {
  constructor(message = "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.") {
    super(message);
    this.name = "OfflineError";
  }
}

/** The server answered with an error; `status` is its HTTP status. */
export class ApiResponseError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiResponseError";
    this.status = status;
  }
}

/** A failure that the same request may get past (no connection, server error): the toast offers "Ponów" (#208). */
export const isRetryable = (error: unknown): boolean =>
  error instanceof OfflineError || (error instanceof ApiResponseError && error.status >= 500);

/**
 * Calls an `/api/auth` endpoint and returns `data`, or throws an Error whose
 * message is ready to show (the API's Polish text when there is one).
 * A wrong password is a 403, so it lands here as a normal error; only a
 * session-rejecting 401 goes through authFetch's reload.
 */
export async function accountRequest<T = null>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  return apiRequest<T>(`${AUTH_URL}${path}`, method, body);
}

/** Same as accountRequest, for any authenticated API URL (e.g. `/api/feedback`). */
export async function apiRequest<T = null>(
  url: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await authFetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    // Network failures and timeouts are TypeErrors; anything else (the
    // "session expired" error of authFetch) already carries its message.
    if (error instanceof ForeignResponseError && error.status >= 500) throw new OfflineError(SERVER_DOWN);
    if (error instanceof TypeError) throw new OfflineError();
    throw error;
  }

  if (response.status === 204) return null as T;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new ApiResponseError(
      // Field validation errors carry the readable text in `details`.
      serverErrorText(result, SERVER_DOWN),
      response.status,
    );
  }
  return result.data as T;
}

/**
 * Changes the password and stores the token the server returns: every other
 * session is logged out, this one continues on the new token.
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  const { token } = await accountRequest<{ token: string }>("/change-password", "POST", {
    currentPassword,
    newPassword,
  });
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}

/**
 * Swaps the stored token for a fresh one, at most once per RENEW_INTERVAL_MS
 * and only when online, so an active user is never logged out by expiry.
 * Returns the new token, or null when nothing was renewed. Never throws: any
 * failure is ignored, except our API's 401, which authFetch turns into a logout.
 */
export async function renewSession(now = Date.now()): Promise<string | null> {
  const sentToken = localStorage.getItem(TOKEN_KEY);
  if (!sentToken || !navigator.onLine) return null;

  const renewedAt = Number(localStorage.getItem(RENEWED_AT_KEY)) || 0;
  if (renewedAt <= now && now - renewedAt < RENEW_INTERVAL_MS) return null;

  try {
    const response = await authFetch(`${AUTH_URL}/renew`, { method: "POST" });
    if (!response.ok) return null;
    const token: unknown = (await response.json())?.data?.token;
    // The user may have logged out or changed the password while this was in flight.
    if (typeof token !== "string" || !token || localStorage.getItem(TOKEN_KEY) !== sentToken) {
      return null;
    }
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(RENEWED_AT_KEY, String(now));
    return token;
  } catch {
    return null;
  }
}

/** Downloads everything the account owns (GET /export) as a JSON file. */
export async function downloadAccountExport(): Promise<void> {
  const data = await accountRequest<unknown>("/export", "GET");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `gymgate-dane-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
