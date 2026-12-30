// @vitest-environment jsdom
// Nothing the user saved may be lost (ADR 124). Real store, real queue, real authFetch; only the network is played here.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("./AuthContext", () => {
  const user = { id: "u1", firstName: "T", lastName: "U", email: "t@example.com" };
  return { useAuth: () => ({ user }) };
});

import { DataProvider, useData } from "./data";
import { localStore } from "@/utils/localStore";
import { syncManager } from "@/utils/syncManager";

type Row = Record<string, any>;
const json = (status: number, data: unknown) =>
  new Response(JSON.stringify({ success: status < 400, data }), { status, headers: { "Content-Type": "application/json" } });
const page = (status: number) => new Response("<html>Wi-Fi</html>", { status, headers: { "Content-Type": "text/html" } });

/** A server that dedupes creates by clientId, like the real one. */
let workouts: Row[];
/** Stands between the app and the server; null lets the request through. `after` runs once the server has handled it. */
let network: { before?: () => Promise<Response> | Response | null; after?: () => Promise<Response> | null };
let handled: string[];

const create = (list: Row[], row: Row) => {
  const existing = list.find((r) => r.clientId === row.clientId);
  if (existing) return existing;
  list.push(row);
  return row;
};

const server = (path: string, method: string, body: Row): Response => {
  if (path === "/api/sync/workouts") {
    const versioned = workouts.map((w): Row => ({ ...w, serverVersion: JSON.stringify(w) }));
    return json(200, { ids: workouts.map((w) => w.id), changed: versioned.filter((w) => body.known[w.id as string] !== w.serverVersion) });
  }
  if (method !== "GET") handled.push(`${method} ${path}`);
  const items = workouts.flatMap((w) => w.items as Row[]);
  let m;
  if (path === "/api/workouts" && method === "POST") {
    return json(201, create(workouts, { id: `w${workouts.length + 1}`, userId: "u1", status: "DRAFT", skippedPlanExerciseIds: [], ...body, items: [] }));
  }
  if (path === "/api/workouts") return json(200, workouts);
  if (path === "/api/workouts/active") return json(200, { activeWorkoutId: workouts.find((w) => w.status === "DRAFT")?.id ?? null });
  if ((m = path.match(/^\/api\/workouts\/items\/([^/]+)\/sets$/))) {
    const item = items.find((i) => i.id === m![1]);
    if (!item) return json(404, null);
    return json(201, create(item.sets, { id: `s${items.flatMap((i) => i.sets).length + 1}`, ...body, weight: String(body.weight) }));
  }
  if ((m = path.match(/^\/api\/workouts\/sets\/([^/]+)$/))) {
    const set = items.flatMap((i) => i.sets as Row[]).find((s) => s.id === m![1]);
    if (!set) return json(404, null);
    Object.assign(set, body, body.weight === undefined ? {} : { weight: String(body.weight) });
    return json(200, set);
  }
  if ((m = path.match(/^\/api\/workouts\/([^/]+)$/))) {
    const workout = workouts.find((w) => w.id === m![1]);
    if (!workout) return json(404, null);
    if (method === "PATCH") Object.assign(workout, body);
    return json(200, workout);
  }
  return json(200, []);
};

const wrapper = ({ children }: { children: React.ReactNode }) => <DataProvider>{children}</DataProvider>;
type App = ReturnType<typeof renderHook<ReturnType<typeof useData>, unknown>>;
let app: App;
const open = async () => {
  app = renderHook(() => useData(), { wrapper });
  await waitFor(() => expect(app.result.current.isLoading).toBe(false));
};
const STORES = ["workouts", "activeWorkout", "pendingSync", "metadata"] as const;
const online = (value: boolean) => Object.defineProperty(navigator, "onLine", { value, configurable: true });
let endHanging: Array<() => void> = [];
const never = () => new Promise<Response>((_resolve, reject) => endHanging.push(() => reject(new TypeError("killed"))));
/** The system kills the app: the new one starts from exactly what was on the disk at that moment. */
const killAndReopen = async () => {
  const disk = await Promise.all(STORES.map((store) => localStore.getAll<{ id: string }>(store)));
  app.unmount();
  online(false);
  // Requests of the killed app end without a trace: whatever it writes after its death is undone below.
  // Also one that it only starts now: on a slow machine it would hang past the kill and hold the queue of the new app.
  network = { before: () => Promise.reject(new TypeError("killed")) };
  endHanging.forEach((end) => end());
  endHanging = [];
  await new Promise((r) => setTimeout(r, 30));
  for (const [i, store] of STORES.entries()) await localStore.replaceAll(store, disk[i]);
  online(true);
  network = {};
  await open();
};
const settled = () => waitFor(async () => expect(await localStore.getPendingSyncOperations()).toEqual([]), { timeout: 3000 });
const serverSets = () => workouts[0].items[0].sets.map((s: Row) => [s.weight, s.repetitions]);
const shownSets = () => app.result.current.workouts[0].items[0].sets.map((s) => [s.weight, s.repetitions]);
const add = (weight: number, setNumber: number) => app.result.current.addSet("w1", "i1", { weight, repetitions: 8, setNumber });
const deviceWorkout = async () => (await localStore.get<Row>("workouts", "w1"))!;

beforeEach(async () => {
  await localStore.clearAll();
  handled = [];
  network = {};
  workouts = [{
    id: "w1", userId: "u1", status: "DRAFT", workoutDate: new Date().toISOString(), skippedPlanExerciseIds: [],
    items: [{ id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, exercise: { id: "e1", name: "Przysiad", muscleGroups: [] }, sets: [] }],
  }];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const blocked = method === "GET" ? null : network.before?.();
    if (blocked) return blocked;
    const answer = server(new URL(url, "http://x").pathname, method, init.body ? JSON.parse(String(init.body)) : {});
    return (method === "GET" ? null : network.after?.()) ?? answer;
  });
});
afterEach(() => {
  app.unmount();
  endHanging.forEach((end) => end());
  endHanging = [];
  vi.unstubAllGlobals();
});

describe("nothing saved is lost", () => {
  it("the app is killed before the set reaches the server", async () => {
    await open();
    network.before = never;
    await act(async () => { void add(100, 1); await new Promise((r) => setTimeout(r, 30)); });
    expect(serverSets()).toEqual([]);
    await killAndReopen();
    await settled();
    expect(serverSets()).toEqual([["100", 8]]);
    await waitFor(() => expect(shownSets()).toEqual([["100", 8]]));
  });

  it("the app is killed after the server saved the set but before the answer: no duplicate", async () => {
    await open();
    network.after = never;
    await act(async () => { void add(100, 1); await new Promise((r) => setTimeout(r, 30)); });
    expect(serverSets()).toEqual([["100", 8]]);
    await killAndReopen();
    await settled();
    expect(serverSets()).toEqual([["100", 8]]);
  });

  it.each([
    ["a Wi-Fi login page", () => page(200)],
    ["the hosting's 404", () => page(404)],
    ["a broken connection", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a server error", () => json(500, null)],
    ["a gateway error", () => page(502)],
  ])("%s: sets, a changed weight and the finish stay, and arrive later", async (_name, answer) => {
    await open();
    await act(() => add(100, 1));
    const setId = app.result.current.workouts[0].items[0].sets[0].id;
    network.before = answer;
    await act(() => app.result.current.updateSet("w1", setId, { weight: 110 }));
    await act(() => add(120, 2));
    await act(() => app.result.current.updateWorkout("w1", { status: "COMPLETED" }));
    await act(() => app.result.current.refetchAll());
    expect(shownSets()).toEqual([["110", 8], ["120", 8]]);
    expect((await deviceWorkout()).items[0].sets).toHaveLength(2);
    expect((await deviceWorkout()).status).toBe("COMPLETED");

    await killAndReopen();
    await act(() => syncManager.syncNow());
    await settled();
    expect(serverSets()).toEqual([["110", 8], ["120", 8]]);
    expect(workouts[0].status).toBe("COMPLETED");
    // The finish goes last: the sets first.
    expect(handled.at(-1)).toBe("PATCH /api/workouts/w1");
  });

  it.each([["a server error", () => json(500, null)], ["a Wi-Fi login page", () => page(200)]])(
    "a workout can be started during %s, once",
    async (_name, answer) => {
      workouts = [];
      await open();
      network.before = answer;
      await act(async () => void (await app.result.current.createWorkout({ workoutName: "A" })));
      expect(app.result.current.workouts).toHaveLength(1);
      expect(app.result.current.activeWorkoutId).toMatch(/^temp_workout_/);
      await killAndReopen();
      await act(() => syncManager.syncNow());
      await settled();
      expect(workouts).toHaveLength(1);
      await waitFor(() => expect(app.result.current.activeWorkoutId).toBe("w1"));
      expect(app.result.current.workouts.map((w) => w.id)).toEqual(["w1"]);
    },
  );

  /** The create waits at the network until release(). */
  const heldCreate = async () => {
    workouts = [];
    await open();
    let release = () => {};
    const gate = new Promise<null>((resolve) => (release = () => resolve(null)));
    let first = true;
    network.before = () => {
      if (!first) return null;
      first = false;
      return gate as unknown as Promise<Response>;
    };
    return () => act(async () => release());
  };

  it("a new workout opens before the server answers, and what is changed meanwhile reaches the server", async () => {
    const release = await heldCreate();
    let id = "";
    await act(async () => void (id = (await app.result.current.createWorkout({ workoutName: "A" })).id));
    expect(app.result.current.getWorkout(id)?.workoutName).toBe("A");
    expect(app.result.current.activeWorkoutId).toBe(id);
    await act(() => app.result.current.completeWorkout(id, 60));
    await release();
    await settled();
    expect(workouts).toHaveLength(1);
    expect(workouts[0]).toMatchObject({ status: "COMPLETED", durationSeconds: 60 });
    expect(app.result.current.getWorkout(id)).toMatchObject({ id: "w1", status: "COMPLETED" });
    expect(app.result.current.workouts).toHaveLength(1);
    await waitFor(() => expect(app.result.current.activeWorkoutId).toBeNull());
  });

  it("the app killed right after the tap: the workout is there and is sent once", async () => {
    workouts = [];
    await open();
    network.before = never;
    await act(async () => void (await app.result.current.createWorkout({ workoutName: "A" })));
    await waitFor(async () => expect(await localStore.getPendingSyncOperations()).toHaveLength(1));
    await killAndReopen();
    await settled();
    expect(workouts).toHaveLength(1);
  });

  it("quick taps while the first set hangs: every set once, in order", async () => {
    await open();
    let release = () => {};
    const gate = new Promise<null>((resolve) => (release = () => resolve(null)));
    let first = true;
    network.before = () => {
      if (!first) return null;
      first = false;
      return gate.then(() => { throw new TypeError("Failed to fetch"); });
    };
    await act(async () => {
      const taps = [add(100, 1), add(105, 2), add(110, 3)];
      setTimeout(release, 30);
      await Promise.all(taps);
    });
    await settled();
    expect(serverSets()).toEqual([["100", 8], ["105", 8], ["110", 8]]);
    expect(shownSets()).toEqual([["100", 8], ["105", 8], ["110", 8]]);
  });

  it("a change the server keeps refusing stays on the screen after a refresh", async () => {
    await open();
    await act(() => add(100, 1));
    network.before = () => json(400, null);
    await act(() => add(120, 2));
    for (let i = 0; i < 5; i++) await act(() => syncManager.syncNow());
    expect((await localStore.getPendingSyncOperations()).map((op) => op.permanentlyFailed)).toEqual([true]);
    await act(() => app.result.current.refetchAll());
    await act(() => app.result.current.refreshWorkout("w1"));
    expect(shownSets()).toEqual([["100", 8], ["120", 8]]);

    network = {};
    await act(() => app.result.current.syncNow());
    await settled();
    expect(serverSets()).toEqual([["100", 8], ["120", 8]]);
  });

  it("a short outage with many taps does not use up the retries", async () => {
    await open();
    network.before = () => json(500, null);
    for (let i = 1; i <= 6; i++) {
      await act(() => add(100, i));
      // Corrected at once: this change can go only after its set, which the server has not taken yet.
      const { id } = app.result.current.workouts[0].items[0].sets[i - 1];
      await act(() => app.result.current.updateSet("w1", id, { weight: 100 + i }));
    }
    expect((await localStore.getPendingSyncOperations()).some((op) => op.permanentlyFailed)).toBe(false);
    network = {};
    await act(() => syncManager.syncNow());
    await settled();
    expect(serverSets()).toEqual([1, 2, 3, 4, 5, 6].map((i) => [String(100 + i), 8]));
  });
});
