import { API_BASE } from "@/config/api";
import { TOUR_SKIPPED, tourStorageKey } from "./tour";

/**
 * "Zobacz jak ta osoba" (ADR 110): the whole app in one page load as another person, read only. Imported before everything
 * else in main.tsx. The page gets its own empty storage, so nothing of the admin's on this device is read or overwritten,
 * and one `fetch` that names the person and answers every change by itself. The server checks all of it again.
 */
const PARAM = "podglad";
const OPEN_PANEL = "gymgate-open-admin";
const PANEL_PERSON = "gymgate-open-admin-person";
const TOKEN_KEY = "gymgate_token";
const VIEW_DB = "gymgate_view";
export const VIEW_REFUSED = "To tylko podgląd. Tu niczego nie zmienisz.";
export const VIEW_ENDED = "Podgląd się skończył. Trwa najwyżej godzinę.";

const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get(PARAM);
/** The person looked at; null = the app as usual. */
export const viewedUserId = asked && /^[0-9a-f-]{36}$/i.test(asked) ? asked : null;

export const DB_NAME = viewedUserId ? VIEW_DB : "gymgate_db";

export const openView = (userId: string) => location.assign(`/?${PARAM}=${userId}`);

/** Back to the panel, as oneself; `ended` = the view ran out by itself, so the panel says why. */
export const leaveView = (ended = false) => {
  sessionStorage.setItem(OPEN_PANEL, ended ? "ended" : "1");
  if (viewedUserId) sessionStorage.setItem(PANEL_PERSON, viewedUserId);
  // Later than a menu that closes in the same tap: its step back in the history would cancel this.
  setTimeout(() => location.replace("/"), 50);
};

/** Set once, on the page load after `leaveView`. */
export const returnsToPanel = (): "left" | "ended" | null => {
  const mark = viewedUserId ? null : sessionStorage.getItem(OPEN_PANEL);
  const back = mark === null ? null : mark === "ended" ? "ended" : "left";
  if (back) {
    sessionStorage.removeItem(OPEN_PANEL);
    indexedDB.deleteDatabase(VIEW_DB);
  }
  return back;
};

/** The person whose view just ended, once: the panel opens on them again (ADR 132). */
export const personToReopen = (): string | null => {
  const id = viewedUserId ? null : sessionStorage.getItem(PANEL_PERSON);
  if (id) sessionStorage.removeItem(PANEL_PERSON);
  return id;
};

/** The same actions with every change refused before it reaches the screen or the offline queue. */
export const readOnlyActions = <T extends object>(actions: T, onRefused: () => void): T =>
  Object.fromEntries(
    Object.entries(actions).map(([name, run]) => [
      name,
      /^(create|update|delete|add|remove|set|complete|reopen|duplicate|favorite|unfavorite|skip)/.test(name)
        ? () => {
            // After the caller's own error message, so this one stays.
            setTimeout(onRefused);
            return Promise.reject(new Error(VIEW_REFUSED));
          }
        : run,
    ]),
  ) as T;

const memoryStorage = (entries: [string, string][]): Storage => {
  const map = new Map(entries);
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
};

export function startView(userId: string) {
  const real = window.localStorage;
  const kept = Object.keys(real).filter((k) => k === TOKEN_KEY || /theme|system/i.test(k));
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    // The tutorial would cover the view.
    value: memoryStorage([...kept.map((k): [string, string] => [k, real.getItem(k)!]), [tourStorageKey(userId), JSON.stringify(TOUR_SKIPPED)]]),
  });
  indexedDB.deleteDatabase(VIEW_DB);

  const send = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(`${API_BASE}/api/`)) return send(input, init);
    if ((init?.method ?? "GET") !== "GET") {
      return new Response(JSON.stringify({ success: false, error: VIEW_REFUSED }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    const headers = new Headers(init?.headers);
    headers.set("X-View-As", userId);
    const response = await send(url, { ...init, headers });
    // The admin's session or the hour of the view is over: without this the app would show the sign-in screen as nobody.
    if (response.status === 401 || (response.status === 403 && url.endsWith("/auth/me"))) leaveView(true);
    return response;
  };
}

if (viewedUserId) startView(viewedUserId);
