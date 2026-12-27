// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { API_BASE } from "@/config/api";
import { readOnlyActions, startView, VIEW_REFUSED } from "./viewAs";

const real = window.localStorage;
const send = vi.fn(async () => new Response("{}", { status: 200 }));

beforeEach(() => {
  real.clear();
  real.setItem("gymgate_token", "t");
  real.setItem("gymgate_user", "admin");
  vi.stubGlobal("indexedDB", { deleteDatabase: vi.fn() });
  window.fetch = send as typeof fetch;
  send.mockClear();
  startView("p1");
});
afterEach(() => {
  Object.defineProperty(window, "localStorage", { configurable: true, value: real });
  vi.unstubAllGlobals();
});

it("keeps the admin's storage out of the view and untouched by it", () => {
  expect(window.localStorage).not.toBe(real);
  expect(localStorage.getItem("gymgate_token")).toBe("t");
  expect(localStorage.getItem("gymgate_user")).toBeNull();
  localStorage.setItem("gymgate_user", "person");
  localStorage.removeItem("gymgate_token");
  expect(real.getItem("gymgate_user")).toBe("admin");
  expect(real.getItem("gymgate_token")).toBe("t");
});

it("names the person when reading and never sends a change", async () => {
  await fetch(`${API_BASE}/api/plans`, { headers: { Authorization: "Bearer t" } });
  const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
  expect(new Headers(init.headers).get("X-View-As")).toBe("p1");
  expect(new Headers(init.headers).get("Authorization")).toBe("Bearer t");
  const refused = await fetch(`${API_BASE}/api/workouts`, { method: "POST" });
  expect(refused.status).toBe(403);
  expect(send).toHaveBeenCalledTimes(1);
});

it("sends other addresses as they are", async () => {
  await fetch("https://example.com/a.jpg");
  expect(send).toHaveBeenCalledWith("https://example.com/a.jpg", undefined);
});

it("refuses every change before it reaches the store and lets reading through", async () => {
  vi.useFakeTimers();
  const [addSet, getWorkout, refused] = [vi.fn(), vi.fn(() => "w"), vi.fn()];
  const actions = readOnlyActions({ addSet, getWorkout }, refused);
  await expect(actions.addSet()).rejects.toThrow(VIEW_REFUSED);
  vi.runAllTimers();
  expect(refused).toHaveBeenCalledOnce();
  expect(addSet).not.toHaveBeenCalled();
  expect(actions.getWorkout()).toBe("w");
  vi.useRealTimers();
});
