// @vitest-environment jsdom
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
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    await act(async () => {
      await result.current.logout();
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy.mock.calls[0][0]).toContain("(2)");
    expect(result.current.user?.id).toBe("u1");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
    expect((await localStore.getPendingSyncOperations()).length).toBe(2);
    expect(syncManager.shutdown).not.toHaveBeenCalled();
  });

  it("logs out without asking when nothing is pending", async () => {
    const { result } = await renderLoggedIn();
    const confirmSpy = vi.spyOn(window, "confirm");

    await act(async () => {
      await result.current.logout();
    });

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(result.current.user).toBeNull();
  });
});
