// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePlanActions } from "./usePlanActions";
import type { DataStore } from "./useDataStore";

const m = vi.hoisted(() => ({ authFetch: vi.fn(), put: vi.fn() }));
vi.mock("@/utils/auth", () => ({ authFetch: m.authFetch, getAuthHeaders: () => ({}) }));
vi.mock("@/utils/localStore", () => ({ localStore: { put: m.put, delete: vi.fn() } }));
vi.mock("@/config/api", () => ({ API_BASE: "http://api" }));

const store = (setPlans = vi.fn()) => ({ plansRef: { current: [] }, setPlans, fetchAllFromServer: vi.fn() }) as unknown as DataStore;

describe("usePlanActions.createPlanVersion (ADR 046)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("POSTs to /versions and swaps the returned plan into the store and the local cache", async () => {
    const plan = { id: "p1", currentVersion: 2 };
    m.authFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({ data: plan }) });
    const setPlans = vi.fn();
    const { result } = renderHook(() => usePlanActions(store(setPlans)));

    expect(await result.current.createPlanVersion("p1")).toEqual(plan);

    expect(m.authFetch).toHaveBeenCalledWith("http://api/api/plans/p1/versions", expect.objectContaining({ method: "POST" }));
    const update = setPlans.mock.calls[0]![0] as (p: unknown[]) => unknown[];
    expect(update([{ id: "p1", currentVersion: 1 }, { id: "p2" }])).toEqual([plan, { id: "p2" }]);
    expect(m.put).toHaveBeenCalledWith("plans", plan);
  });

  it("surfaces the server's message and leaves the store alone on a refusal", async () => {
    m.authFetch.mockResolvedValue({ ok: false, json: () => Promise.resolve({ error: "Możesz tworzyć wersje tylko własnych planów" }) });
    const setPlans = vi.fn();
    const { result } = renderHook(() => usePlanActions(store(setPlans)));

    await expect(result.current.createPlanVersion("p1")).rejects.toThrow(/wersje/);
    expect(setPlans).not.toHaveBeenCalled();
  });

  it("needs a connection", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { result } = renderHook(() => usePlanActions(store()));
    await expect(result.current.createPlanVersion("p1")).rejects.toThrow(/Brak połączenia/);
    expect(m.authFetch).not.toHaveBeenCalled();
    online.mockRestore();
  });
});

describe("usePlanActions.duplicatePlan (#402)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends the name the user typed, and no body without one", async () => {
    m.authFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({ data: { id: "copy" } }) });
    const { result } = renderHook(() => usePlanActions(store()));

    await result.current.duplicatePlan("b1", "Mój FBW");
    expect(m.authFetch).toHaveBeenLastCalledWith("http://api/api/plans/b1/duplicate", expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "Mój FBW" }) }));

    await result.current.duplicatePlan("b1");
    expect(m.authFetch.mock.calls.at(-1)![1]).not.toHaveProperty("body");
  });
});
