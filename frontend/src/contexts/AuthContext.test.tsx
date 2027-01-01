// @vitest-environment jsdom
import { loadProgressionSettings, saveProgressionSettings, saveTraining, waitingHints, waitingTraining } from "@/utils/progressionStore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import React from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

vi.mock("../utils/syncManager", () => {
  const syncManager = { shutdown: vi.fn(async () => {}) };
  return { syncManager, default: syncManager };
});

import { AuthProvider, useAuth } from "./AuthContext";
import { syncManager } from "../utils/syncManager";
import { localStore } from "../utils/localStore";
import { FETCH_TIMEOUT_MS } from "../utils/auth";

const TOKEN_KEY = "gymgate_token";
const USER_KEY = "gymgate_user";
const user = { id: "u1", email: "a@b.pl", firstName: "A", lastName: "B", isAdmin: false };

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

const response = (status: number, body: string) => new Response(body, { status });
const stubFetch = (impl: (url: string, init?: RequestInit) => Promise<Response>) =>
  vi.stubGlobal("fetch", vi.fn(impl));

const renderAuth = async () => {
  const hook = renderHook(() => useAuth(), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
};

const seedSession = () => {
  localStorage.setItem(TOKEN_KEY, "tok");
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

const pendingOp = {
  type: "create" as const,
  entity: "set" as const,
  endpoint: "/api/workouts/items/i1/sets",
  method: "POST",
  timestamp: 1,
  retries: 0,
};

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  await localStore.clearAll();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AuthContext session check on load", () => {
  it.each([
    ["403 from a captive portal", 403, JSON.stringify({ success: false })],
    ["401 with an HTML body", 401, "<html>Wi-Fi login</html>"],
    ["502 HTML page", 502, "<html>Bad Gateway</html>"],
  ])("keeps the session on %s", async (_name, status, body) => {
    seedSession();
    stubFetch(async () => response(status, body));

    const { result } = await renderAuth();
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
  });

  it("logs out when our API rejects the token (401 + { success: false })", async () => {
    seedSession();
    stubFetch(async () =>
      response(401, JSON.stringify({ success: false, error: "Nieprawidłowy lub wygasły token" })),
    );

    const { result } = await renderAuth();

    await waitFor(() => expect(result.current.user).toBeNull());
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});

describe("AuthContext.login", () => {
  it("gives a readable Polish error when the server answers with an HTML 502", async () => {
    stubFetch(async () => response(502, "<html>Bad Gateway</html>"));
    const { result } = await renderAuth();

    await expect(result.current.login("a@b.pl", "x")).rejects.toThrow(
      "Serwer jest chwilowo niedostępny",
    );
  });

  it("passes the API's own error message through", async () => {
    stubFetch(async () =>
      response(401, JSON.stringify({ success: false, error: "Nieprawidłowy email lub hasło" })),
    );
    const { result } = await renderAuth();

    await expect(result.current.login("a@b.pl", "x")).rejects.toThrow(
      "Nieprawidłowy email lub hasło",
    );
  });

  it("shows the first validation detail instead of the generic 'Nieprawidłowe dane' (#191)", async () => {
    stubFetch(async () =>
      response(400, JSON.stringify({ success: false, error: "Validation failed", details: [{ message: "Hasło musi mieć co najmniej 8 znaków" }] })),
    );
    const { result } = await renderAuth();

    await expect(result.current.login("a@b.pl", "x")).rejects.toThrow("Hasło musi mieć co najmniej 8 znaków");
  });

  it("times out a hanging request with a readable Polish error", async () => {
    const { result } = await renderAuth();
    vi.useFakeTimers();
    stubFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );

    const assertion = expect(result.current.login("a@b.pl", "x")).rejects.toThrow(
      "Brak połączenia z serwerem",
    );
    await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + 1);
    await assertion;
  });

  it("stores the session on success", async () => {
    stubFetch(async () =>
      response(200, JSON.stringify({ success: true, data: { token: "new-tok", user } })),
    );
    const { result } = await renderAuth();

    await act(async () => {
      await result.current.login("a@b.pl", "x");
    });

    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("new-tok");
  });
});

describe("AuthContext.logout", () => {
  const renderLoggedIn = async () => {
    seedSession();
    stubFetch(async () => response(200, JSON.stringify({ success: true, data: user })));
    const hook = await renderAuth();
    await waitFor(() => expect(hook.result.current.user?.id).toBe("u1"));
    return hook;
  };

  it("stops the sync and wipes every store (including exercises, plans and the queue) before the session ends", async () => {
    const { result } = await renderLoggedIn();
    await Promise.all([
      localStore.put("workouts", { id: "w1" }),
      localStore.put("exercises", { id: "e1" }),
      localStore.put("plans", { id: "p1" }),
      localStore.addIdMappings({ temp_item_1: "i1" }),
    ]);

    await act(async () => {
      await result.current.logout();
    });

    expect(syncManager.shutdown).toHaveBeenCalledTimes(1);
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    for (const store of ["workouts", "exercises", "plans", "pendingSync", "metadata"] as const) {
      expect(await localStore.getAll(store)).toEqual([]);
    }
  });

  it("asks for confirmation naming the number of unsynced changes, and keeps everything when declined", async () => {
    const { result } = await renderLoggedIn();
    await localStore.addPendingSync(pendingOp);
    await localStore.addPendingSync(pendingOp);
    const confirmUnsynced = vi.fn(async () => false);

    await act(async () => {
      await result.current.logout({ confirmUnsynced });
    });

    expect(confirmUnsynced).toHaveBeenCalledTimes(1);
    expect(confirmUnsynced).toHaveBeenCalledWith(2);
    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
    expect((await localStore.getPendingSyncOperations()).length).toBe(2);
    expect(syncManager.shutdown).not.toHaveBeenCalled();
  });

  it("offline, a queued feedback report counts as an unsynced change", async () => {
    const { result } = await renderLoggedIn();
    await localStore.setMetadata("pendingFeedback", [{ id: "f1", body: {}, createdAt: "", attempts: 0 }]);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const confirmUnsynced = vi.fn(async () => false);

    await act(async () => {
      await result.current.logout({ confirmUnsynced });
    });

    expect(confirmUnsynced).toHaveBeenCalledWith(1);
    expect(await localStore.getMetadata("pendingFeedback")).toHaveLength(1);
  });

  it("online, queued feedback is sent before the wipe, so logout does not ask", async () => {
    const { result } = await renderLoggedIn();
    await localStore.setMetadata("pendingFeedback", [{ id: "f1", body: { type: "BUG" }, createdAt: "", attempts: 0 }]);
    const confirmUnsynced = vi.fn(async () => false);

    await act(async () => {
      await result.current.logout({ confirmUnsynced });
    });

    expect(confirmUnsynced).not.toHaveBeenCalled();
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes("/feedback"))).toBe(true);
  });

  it("logs out without asking when nothing is pending", async () => {
    const { result } = await renderLoggedIn();
    const confirmUnsynced = vi.fn(async () => false);

    await act(async () => {
      await result.current.logout({ confirmUnsynced });
    });

    expect(confirmUnsynced).not.toHaveBeenCalled();
    expect(result.current.user).toBeNull();
  });
});

describe("AuthContext account self-service", () => {
  const ok = (data: unknown) => response(200, JSON.stringify({ success: true, data }));
  const calls = () => vi.mocked(fetch).mock.calls as unknown as [string, RequestInit?][];

  /** Logged-in provider whose API answers by "METHOD /path under /api/auth". */
  const renderWithApi = async (routes: Record<string, () => Response>) => {
    seedSession();
    stubFetch(async (url, init) => {
      const key = `${init?.method ?? "GET"} ${url.split("/api/auth")[1]}`;
      const route = routes[key] ?? { "GET /me": () => ok(user) }[key];
      return route ? route() : response(500, JSON.stringify({ success: false, error: "no route" }));
    });
    const hook = await renderAuth();
    await waitFor(() => expect(calls().some(([url]) => url.endsWith("/auth/me"))).toBe(true));
    return hook;
  };

  it.each([
    ["moves to an account that has none", null, true],
    ["gives way to the one already on the account", [{ week: 0, goal: 4 }], false],
  ])("a weekly goal kept in this browser %s (ADR 022)", async (_name, onAccount, sent) => {
    localStorage.setItem("gymgate-weekly-goal", "2");
    let weeklyGoals: unknown = onAccount;
    const { result } = await renderWithApi({
      "GET /me": () => ok({ ...user, weeklyGoals }),
      "PATCH /me": () => ok({ ...user, weeklyGoals: (weeklyGoals = [{ week: 0, goal: 2 }]) }),
    });
    await waitFor(() => expect(localStorage.getItem("gymgate-weekly-goal")).toBeNull());
    expect(result.current.user?.weeklyGoals).toEqual(onAccount ?? [{ week: 0, goal: 2 }]);
    const patch = calls().find(([, init]) => init?.method === "PATCH");
    expect(patch ? JSON.parse(String(patch[1]?.body)) : null).toEqual(sent ? { weeklyGoals: [{ week: 0, goal: 2 }] } : null);
  });

  it("deleteAccount wipes local data and logs out without the unsynced-changes prompt", async () => {
    const { result } = await renderWithApi({ "DELETE /account": () => ok(null) });
    await localStore.put("workouts", { id: "w1" });
    await localStore.addPendingSync(pendingOp);

    await act(async () => {
      await result.current.deleteAccount("secret1");
    });

    const request = calls().find(([, init]) => init?.method === "DELETE")!;
    expect(JSON.parse(request[1]?.body as string)).toEqual({ password: "secret1" });
    expect(syncManager.shutdown).toHaveBeenCalledTimes(1);
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(USER_KEY)).toBeNull();
    for (const store of ["workouts", "pendingSync", "metadata"] as const) {
      expect(await localStore.getAll(store)).toEqual([]);
    }
  });

  it("deleteAccount with a wrong password (403) shows the error and keeps the session and local data", async () => {
    const { result } = await renderWithApi({
      "DELETE /account": () => response(403, JSON.stringify({ success: false, error: "Nieprawidłowe hasło" })),
    });
    await localStore.addPendingSync(pendingOp);

    await expect(result.current.deleteAccount("wrong")).rejects.toThrow("Nieprawidłowe hasło");

    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
    expect((await localStore.getPendingSyncOperations()).length).toBe(1);
    expect(syncManager.shutdown).not.toHaveBeenCalled();
  });

  it("changePassword continues the session on the returned token", async () => {
    const { result } = await renderWithApi({ "POST /change-password": () => ok({ token: "tok2" }) });

    await act(async () => {
      await result.current.changePassword("secret1", "secret2");
    });

    expect(result.current.token).toBe("tok2");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok2");
    expect(result.current.user?.id).toBe("u1");
  });

  it("refreshUser updates the user in state and in localStorage", async () => {
    let current = user;
    const { result } = await renderWithApi({ "GET /me": () => ok(current) });

    current = { ...user, firstName: "Nowe" };
    await act(async () => {
      await result.current.refreshUser();
    });

    expect(result.current.user?.firstName).toBe("Nowe");
    expect(JSON.parse(localStorage.getItem(USER_KEY)!).firstName).toBe("Nowe");
  });

  it("renews the token after a successful session check on load", async () => {
    const { result } = await renderWithApi({ "POST /renew": () => ok({ token: "renewed" }) });

    await waitFor(() => expect(result.current.token).toBe("renewed"));
    expect(localStorage.getItem(TOKEN_KEY)).toBe("renewed");
  });

  it("stays logged in when the renewal fails", async () => {
    const { result } = await renderWithApi({});

    await waitFor(() => expect(calls().some(([url]) => url.endsWith("/auth/renew"))).toBe(true));
    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
  });
});

describe("AuthContext body weight (ADR 038)", () => {
  const withLog = { ...user, bodyWeights: [{ date: "2026-12-10", kg: 80 }] };
  const seedLog = () => {
    localStorage.setItem(TOKEN_KEY, "tok");
    localStorage.setItem(USER_KEY, JSON.stringify(withLog));
  };

  it("sends one day, shows it at once and keeps the server's user", async () => {
    seedLog();
    const saved = { ...withLog, bodyWeights: [...withLog.bodyWeights, { date: "2026-12-18", kg: 80.4 }] };
    let patch: unknown = null;
    stubFetch(async (_url, init) => {
      if (init?.method === "PATCH") {
        patch = JSON.parse(String(init.body));
        return response(200, JSON.stringify({ success: true, data: saved }));
      }
      return response(200, JSON.stringify({ success: true, data: withLog }));
    });
    const { result } = await renderAuth();
    await act(() => result.current.saveBodyWeight({ date: "2026-12-18", kg: 80.4 }));
    expect(patch).toEqual({ bodyWeight: { date: "2026-12-18", kg: 80.4 } });
    expect(result.current.user?.bodyWeights).toEqual(saved.bodyWeights);
    expect(JSON.parse(localStorage.getItem(USER_KEY)!).bodyWeights).toEqual(saved.bodyWeights);
  });

  it("puts the day back when the request fails and rethrows", async () => {
    seedLog();
    let fail: (() => void) | null = null;
    stubFetch((_url, init) =>
      init?.method === "PATCH"
        ? new Promise((_, reject) => (fail = () => reject(new TypeError("Failed to fetch"))))
        : Promise.resolve(response(200, JSON.stringify({ success: true, data: withLog }))),
    );
    const { result } = await renderAuth();
    let saving!: Promise<void>;
    act(() => {
      saving = result.current.saveBodyWeight({ date: "2026-12-10", kg: null });
    });
    await waitFor(() => expect(result.current.user?.bodyWeights).toEqual([]));
    await waitFor(() => expect(fail).not.toBeNull());
    await act(async () => {
      fail!();
      await expect(saving).rejects.toThrow();
    });
    expect(result.current.user?.bodyWeights).toEqual([{ date: "2026-12-10", kg: 80 }]);
  });

  it("keeps the measure of an exercise the server took, and puts it back when it did not (#591)", async () => {
    seedLog();
    let refuse = false;
    let patch: unknown = null;
    stubFetch(async (_url, init) => {
      if (init?.method !== "PATCH") return response(200, JSON.stringify({ success: true, data: withLog }));
      if (refuse) throw new TypeError("Failed to fetch");
      patch = JSON.parse(String(init.body));
      return response(200, JSON.stringify({ success: true, data: { ...withLog, timedExercises: { plank: true } } }));
    });
    const { result } = await renderAuth();
    await act(() => result.current.saveExerciseTimed("plank", true));
    expect(patch).toEqual({ exerciseTimed: { exerciseId: "plank", timed: true } });
    refuse = true;
    await act(async () => {
      await expect(result.current.saveExerciseTimed("plank", false)).rejects.toThrow();
      await expect(result.current.saveExerciseTimed("bench", true)).rejects.toThrow();
    });
    expect(result.current.user?.timedExercises).toEqual({ plank: true });
  });

  describe("hint settings of the account (#592)", () => {
    const account = (hintSettings: unknown) => response(200, JSON.stringify({ success: true, data: { ...withLog, hintSettings } }));
    const change = (next: object) => saveProgressionSettings({ ...loadProgressionSettings(), ...next });

    it("the account's settings replace the ones kept in this browser", async () => {
      seedLog();
      localStorage.setItem("progression", JSON.stringify({ enabled: false }));
      stubFetch(async () => account({ enabled: true, muted: { bench: true } }));
      await renderAuth();
      await waitFor(() => expect(loadProgressionSettings()).toMatchObject({ enabled: true, muted: ["bench"] }));
    });

    it("an account without any takes this browser's; a change waits for the connection", async () => {
      seedLog();
      localStorage.setItem("progression", JSON.stringify({ enabled: true }));
      const patches: unknown[] = [];
      let stored: object | null = null;
      let down = false;
      stubFetch(async (_url, init) => {
        if (init?.method === "PATCH") {
          if (down) throw new TypeError("Failed to fetch");
          const { hintSettings } = JSON.parse(String(init.body));
          patches.push(hintSettings);
          stored = { ...stored, ...hintSettings };
        }
        return account(stored);
      });
      await renderAuth();
      await waitFor(() => expect(patches).toEqual([{ enabled: true }]));
      await waitFor(() => expect(waitingHints()).toBeNull());

      down = true;
      await act(async () => change({ pace: "often" }));
      expect(waitingHints()).toEqual({ pace: "often" });
      expect(loadProgressionSettings()).toMatchObject({ enabled: true, pace: "often" });
      down = false;
      await act(async () => void window.dispatchEvent(new Event("online")));
      await waitFor(() => expect(patches).toEqual([{ enabled: true }, { pace: "often" }]));
      await waitFor(() => expect(waitingHints()).toBeNull());
    });

    it("a change that did not get through goes out when the app is opened again, without a restart (#717)", async () => {
      seedLog();
      let down = true;
      const patches: unknown[] = [];
      stubFetch(async (_url, init) => {
        if (init?.method !== "PATCH") return account({});
        if (down) throw new TypeError("Failed to fetch");
        patches.push(JSON.parse(String(init.body)).hintSettings);
        return account({ enabled: true });
      });
      await renderAuth();
      await waitFor(() => expect(localStorage.getItem("progression:owner")).not.toBeNull());
      await act(async () => change({ enabled: true }));
      expect(waitingHints()).toEqual({ enabled: true });
      down = false;
      await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
      await waitFor(() => expect(patches).toEqual([{ enabled: true }]));
      await waitFor(() => expect(waitingHints()).toBeNull());
    });

    it("another account in this browser does not get them", async () => {
      seedLog();
      localStorage.setItem("progression", JSON.stringify({ enabled: true }));
      localStorage.setItem("progression:owner", "someone-else");
      stubFetch(async () => account(null));
      await renderAuth();
      await waitFor(() => expect(loadProgressionSettings().enabled).toBe(false));
      expect(waitingHints()).toBeNull();
    });
  });

  describe("training settings of the account (ADR 173)", () => {
    const account = (data: object) => response(200, JSON.stringify({ success: true, data: { ...withLog, hintSettings: {}, ...data } }));

    it("the account wins for its keys, this browser adds the missing ones", async () => {
      seedLog();
      localStorage.setItem("gymgate-reserve", "1");
      localStorage.setItem("gymgate-plates", "1");
      const patches: unknown[] = [];
      let stored: object = { reserve: false };
      stubFetch(async (_url, init) => {
        if (init?.method === "PATCH") {
          const body = JSON.parse(String(init.body));
          patches.push(body);
          stored = { ...stored, ...body.trainingSettings };
        }
        return account({ trainingSettings: stored });
      });
      await renderAuth();
      await waitFor(() => expect(patches).toEqual([{ trainingSettings: { plates: true } }]));
      expect(localStorage.getItem("gymgate-reserve")).toBe("0");
      await waitFor(() => expect(waitingTraining()).toBeNull());
    });

    it("a server that does not know them gets nothing and the change keeps waiting", async () => {
      seedLog();
      const patches: unknown[] = [];
      stubFetch(async (_url, init) => {
        if (init?.method === "PATCH") patches.push(JSON.parse(String(init.body)));
        return account({});
      });
      await renderAuth();
      await waitFor(() => expect(localStorage.getItem("progression:owner")).not.toBeNull());
      await act(async () => saveTraining("reserve", true));
      expect(patches).toEqual([]);
      expect(waitingTraining()).toEqual({ reserve: true });
      expect(localStorage.getItem("gymgate-reserve")).toBe("1");
    });

    it("another account in this browser does not get them", async () => {
      seedLog();
      localStorage.setItem("gymgate-reserve", "1");
      localStorage.setItem("progression:owner", "someone-else");
      stubFetch(async () => account({ trainingSettings: null }));
      await renderAuth();
      await waitFor(() => expect(localStorage.getItem("gymgate-reserve")).toBeNull());
      expect(waitingTraining()).toBeNull();
    });
  });
});
