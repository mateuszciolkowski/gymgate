// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import type { ReactNode } from "react";
import { cleanup, renderHook, waitFor } from "@testing-library/react";

vi.mock("../utils/syncManager", () => {
  const syncManager = { shutdown: vi.fn(async () => {}) };
  return { syncManager, default: syncManager };
});
vi.mock("@/utils/viewAs", () => ({ viewedUserId: "u1", DB_NAME: "gymgate_view", leaveView: vi.fn() }));

import { loadDeviceValue, loadProgressionSettings, loadRestEnabled, loadRestSeconds } from "@/utils/progressionStore";
import { RESERVE_STORAGE_KEY } from "@/utils/timedSets";
import { AuthProvider, useAuth } from "./AuthContext";

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("the view of a person has the settings of their account from the first render, and sends nothing (#717)", async () => {
  localStorage.setItem("gymgate_token", "tok");
  const person = {
    id: "u1", email: "a@b.pl", firstName: "A", lastName: "B", isAdmin: false,
    hintSettings: { enabled: true, pace: "often" },
    trainingSettings: { reserve: true, restEnabled: true, restSeconds: 180 },
  };
  const methods: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    methods.push(init?.method ?? "GET");
    return new Response(JSON.stringify({ success: true, data: person }), { status: 200 });
  }));

  // What a screen reads when it mounts together with the person.
  const firstSeen: unknown[] = [];
  renderHook(() => {
    const { user } = useAuth();
    if (user && firstSeen.length === 0) firstSeen.push(loadProgressionSettings().enabled, loadRestEnabled());
  }, { wrapper });

  await waitFor(() => expect(firstSeen).toEqual([true, true]));
  expect(loadProgressionSettings()).toMatchObject({ enabled: true, pace: "often" });
  expect(loadDeviceValue(RESERVE_STORAGE_KEY)).toBe("1");
  expect(loadRestSeconds()).toBe(180);
  expect(methods).not.toContain("PATCH");
});
