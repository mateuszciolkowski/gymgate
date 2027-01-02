// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import React from "react";
import { renderHook, waitFor, act } from "@testing-library/react";
import { subscribeToast } from "@/utils/toast";

// --- Mock collaborators -----------------------------------------------------
vi.mock("../utils/syncManager", async (importOriginal) => {
  // Changes of a workout take the real path (real queue in fake-indexeddb); only the background passes are cut off.
  const actual = await importOriginal<typeof import("../utils/syncManager")>();
  const syncManager = {
    start: vi.fn(),
    stop: vi.fn(),
    onSync: vi.fn(() => () => {}),
    onSyncFailure: vi.fn(() => () => {}),
    onWorkoutNotFound: vi.fn(() => () => {}),
    queueOperation: vi.fn(async () => "op-x"),
    queueOperations: vi.fn(async () => undefined),
    sendChange: (...args: Parameters<typeof actual.syncManager.sendChange>) => actual.syncManager.sendChange(...args),
    syncNow: vi.fn(async () => {}),
    getIsOnline: vi.fn(() => true),
  };
  return { ...actual, syncManager, default: syncManager };
});

const mockedFetch = vi.hoisted(() => vi.fn());
vi.mock("../utils/auth", () => ({
  // A server from before ADR 150: the whole list is read. The changed-only refresh runs in dataLoss.test.tsx.
  authFetch: (url: string, options?: RequestInit) =>
    url.endsWith("/api/sync/workouts") ? Promise.resolve({ ok: false, status: 404 }) : options ? mockedFetch(url, options) : mockedFetch(url),
  getAuthHeaders: vi.fn(() => ({ "Content-Type": "application/json" })),
}));

const auth = vi.hoisted(() => ({ user: { id: "u1", firstName: "T", lastName: "U", email: "t@e.com" } }));
vi.mock("./AuthContext", () => ({ useAuth: () => ({ user: auth.user }) }));

import { PlanChangedError } from "../utils/planChanged";
import type { WorkoutPlan } from "../types";
import { DataProvider, useData } from "./data";
import { syncManager } from "../utils/syncManager";
import { localStore, trackWorkoutRequest } from "../utils/localStore";

const mockedSync = syncManager as unknown as Record<string, ReturnType<typeof vi.fn>>;

const makeRes = (status: number, body: unknown = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  clone: () => ({ json: async () => body }),
  json: async () => body,
});

const queued = () => localStore.getPendingSyncOperations();

const isWorkoutPost = (url: unknown, opts: unknown) =>
  String(url).endsWith("/api/workouts") &&
  (opts as RequestInit | undefined)?.method === "POST";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <DataProvider>{children}</DataProvider>
);

const renderData = async () => {
  const hook = renderHook(() => useData(), { wrapper });
  // Let the initial load / fetchAllFromServer settle.
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
};

beforeEach(async () => {
  vi.clearAllMocks();
  await localStore.clearAll();
  // Default: every GET during initial load returns empty data.
  mockedFetch.mockResolvedValue(makeRes(200, { data: [] }));
  mockedSync.queueOperation.mockResolvedValue("op-x");
});

describe("DataContext.createWorkout", () => {
  it("dedupes concurrent calls into a single POST (fixes triple-tap duplicates)", async () => {
    // Deferred POST so both calls overlap before the first resolves.
    let resolvePost: (v: unknown) => void = () => {};
    const postPromise = new Promise((resolve) => {
      resolvePost = resolve;
    });

    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (isWorkoutPost(url, opts)) return postPromise;
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();

    let p1: Promise<unknown>, p2: Promise<unknown>;
    await act(async () => {
      // Fire two creates without awaiting — simulate rapid double tap.
      p1 = result.current.createWorkout({ workoutName: "A" });
      p2 = result.current.createWorkout({ workoutName: "B" });
      // Now release the in-flight POST.
      resolvePost(makeRes(201, { data: { id: "w-real", items: [], status: "DRAFT" } }));
      await Promise.all([p1, p2]);
    });

    // Sent in the background; both taps are over, so a second POST would be here too.
    await waitFor(() => expect(result.current.workouts.map((w) => w.id)).toEqual(["w-real"]));
    expect(mockedFetch.mock.calls.filter(([url, opts]) => isWorkoutPost(url, opts))).toHaveLength(1);
  });

  it("returns the same workout object to both concurrent callers", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (isWorkoutPost(url, opts)) {
        return Promise.resolve(
          makeRes(201, { data: { id: "w-real", items: [], status: "DRAFT" } }),
        );
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();

    let r1: any, r2: any;
    await act(async () => {
      const [a, b] = await Promise.all([
        result.current.createWorkout({ workoutName: "A" }),
        result.current.createWorkout({ workoutName: "B" }),
      ]);
      r1 = a;
      r2 = b;
    });

    expect(r1).toBe(r2);
    await waitFor(() => expect(result.current.getWorkout(r1.id)?.id).toBe("w-real"));
  });

  it("offline create produces a temp workout and queues exactly one sync op", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (isWorkoutPost(url, opts)) {
        // Network failure → offline fallback path.
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();

    let created: any;
    await act(async () => {
      created = await result.current.createWorkout({ workoutName: "Offline" });
    });

    expect(created.id).toMatch(/^temp_workout_/);
    expect(created.status).toBe("DRAFT");

    // Saved first, sent a moment later: wait for the send too, or it is counted in the next test.
    await waitFor(() => expect(mockedFetch.mock.calls.filter(([url, opts]) => isWorkoutPost(url, opts))).toHaveLength(1));
    await waitFor(async () => expect(await queued()).toHaveLength(1));
    const createOps = (await queued()).filter((op) => op.entity === "workout" && op.type === "create");
    expect(createOps.length).toBe(1);
    expect(createOps[0].data).toEqual(
      expect.objectContaining({ workoutName: "Offline", clientTempId: created.id, startedAt: created.createdAt }),
    );
  });

  it("a second create after the first settles is allowed (guard resets)", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (isWorkoutPost(url, opts)) {
        return Promise.resolve(
          makeRes(201, { data: { id: `w-${Math.random()}`, items: [], status: "DRAFT" } }),
        );
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();

    await act(async () => {
      await result.current.createWorkout({ workoutName: "first" });
    });
    await act(async () => {
      await result.current.createWorkout({ workoutName: "second" });
    });

    // Two sequential (non-overlapping) creates => two POSTs.
    await waitFor(() => expect(mockedFetch.mock.calls.filter(([url, opts]) => isWorkoutPost(url, opts))).toHaveLength(2));
  });

  describe("the plan is gone on the server", () => {
    const refuse = () => {
      let answer: () => void = () => {};
      const gate = new Promise<void>((resolve) => (answer = resolve));
      mockedFetch.mockImplementation(async (url: unknown, opts: unknown) => {
        if (isWorkoutPost(url, opts)) {
          await gate;
          return makeRes(404, { success: false });
        }
        return makeRes(200, { data: String(url).endsWith("/api/exercises") ? [{ id: "e1", name: "Przysiad", muscleGroups: [], photos: [] }] : [] });
      });
      return () => act(async () => answer());
    };

    it("the empty workout goes away with a message", async () => {
      const toast = vi.fn();
      const unsubscribe = subscribeToast(toast);
      const answer = refuse();
      const { result } = await renderData();
      await act(async () => void (await result.current.createWorkout({ workoutPlanId: "p1" })));
      expect(result.current.workouts).toHaveLength(1);
      await answer();
      await waitFor(() => expect(result.current.workouts).toEqual([]));
      await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ message: "Tego planu już nie ma. Wybierz inny." })));
      expect(result.current.activeWorkoutId).toBeNull();
      expect(await localStore.getAll("workouts")).toEqual([]);
      expect(await queued()).toEqual([]);
      unsubscribe();
    });

    it("a workout with an exercise stays and is sent again without the plan", async () => {
      const answer = refuse();
      const { result } = await renderData();
      await waitFor(() => expect(result.current.exercises).toHaveLength(1));
      let id = "";
      await act(async () => void (id = (await result.current.createWorkout({ workoutPlanId: "p1" })).id));
      await act(() => result.current.addExerciseToWorkout(id, "e1"));
      await answer();
      await waitFor(() => expect(mockedSync.queueOperations).toHaveBeenCalled());
      const [[operation]] = mockedSync.queueOperations.mock.calls[0];
      expect(operation.data).toMatchObject({ clientTempId: id });
      expect(operation.data.workoutPlanId).toBeUndefined();
      expect(result.current.getWorkout(id)).toMatchObject({ workoutPlanId: null, items: [expect.objectContaining({ exerciseId: "e1" })] });
    });
  });
});

describe("DataContext.addSet 404 handling (data-loss fix)", () => {
  const exercise = {
    id: "e1",
    name: "Squat",
    muscleGroups: [],
    description: undefined,
    photos: [],
    creator: { id: "u1", firstName: "T", lastName: "U", email: "t@e.com" },
  };
  const workout = {
    id: "w1",
    userId: "u1",
    status: "DRAFT",
    workoutDate: new Date().toISOString(),
    workoutName: "W",
    gymName: null,
    location: null,
    workoutNotes: null,
    workoutPlanId: null,
    skippedPlanExerciseIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [
      {
        id: "i1",
        workoutId: "w1",
        exerciseId: "e1",
        orderInWorkout: 1,
        notes: null,
        previousNote: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        exercise: { id: "e1", name: "Squat", muscleGroups: [], description: null, photos: [] },
        sets: [],
      },
    ],
  };

  const installFetch = (onSetPost: () => Promise<unknown>) => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.includes("/items/i1/sets")) return onSetPost();
      if (u.endsWith("/api/workouts/active")) {
        return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      }
      if (u.endsWith("/api/workouts/w1")) {
        return Promise.resolve(makeRes(200, { data: workout }));
      }
      if (u.endsWith("/api/workouts")) {
        return Promise.resolve(makeRes(200, { data: [workout] }));
      }
      if (u.includes("/api/exercises")) {
        return Promise.resolve(makeRes(200, { data: [exercise] }));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });
  };

  it("on set 404 reconciles the single workout (refreshWorkout) instead of purging it", async () => {
    installFetch(() => Promise.resolve(makeRes(404, {})));

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
    });

    // Workout must NOT be purged from local state.
    expect(result.current.workouts.find((w) => w.id === "w1")).toBeTruthy();

    // A reconcile GET for that single workout must have been issued.
    const refreshCalls = mockedFetch.mock.calls.filter(
      ([url, opts]) =>
        String(url).endsWith("/api/workouts/w1") &&
        ((opts as RequestInit | undefined)?.method ?? "GET") === "GET",
    );
    expect(refreshCalls.length).toBeGreaterThanOrEqual(1);

    // No sync op queued for a 404 set.
    expect(await queued()).toEqual([]);
  });

  it("on set success the optimistic set is kept and no reconcile/queue happens", async () => {
    installFetch(() => Promise.resolve(makeRes(201, { data: { id: "s-real" } })));

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
    });

    const w = result.current.workouts.find((x) => x.id === "w1");
    expect(w?.items[0].sets.length).toBe(1);
  });

  it("addSet sends clientId matching the optimistic temp set id (backend idempotency)", async () => {
    installFetch(() => Promise.resolve(makeRes(201, { data: { id: "s-real" } })));

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
    });

    const setPostCall = mockedFetch.mock.calls.find(
      ([url, opts]) =>
        String(url).includes("/items/i1/sets") &&
        (opts as RequestInit | undefined)?.method === "POST",
    );
    const sentBody = JSON.parse((setPostCall?.[1] as RequestInit).body as string);
    expect(sentBody.clientId).toMatch(/^temp_set_/);
  });
});

describe("DataContext.refreshWorkout epoch guard", () => {
  const exercise = {
    id: "e1",
    name: "Squat",
    muscleGroups: [],
    description: undefined,
    photos: [],
    creator: { id: "u1", firstName: "T", lastName: "U", email: "t@e.com" },
  };
  const workout = {
    id: "w1",
    userId: "u1",
    status: "DRAFT",
    workoutDate: new Date().toISOString(),
    workoutName: "W",
    gymName: null,
    location: null,
    workoutNotes: null,
    workoutPlanId: null,
    skippedPlanExerciseIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [
      {
        id: "i1",
        workoutId: "w1",
        exerciseId: "e1",
        orderInWorkout: 1,
        notes: null,
        previousNote: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        exercise: { id: "e1", name: "Squat", muscleGroups: [], description: null, photos: [] },
        sets: [],
      },
    ],
  };

  it("does NOT overwrite local sets when a local workout write lands while the reconcile GET is in flight", async () => {
    mockedFetch.mockImplementation(async (url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      // Seria trafia na 404 → addSet uruchamia refreshWorkout("w1").
      if (method === "POST" && u.includes("/items/i1/sets")) return makeRes(404, {});
      if (method === "GET" && u.endsWith("/api/workouts/w1")) {
        // Użytkownik zapisuje coś lokalnie w trakcie trwania GET-a
        // (rośnie workoutWriteEpoch) — odpowiedź serwera jest już nieaktualna.
        await localStore.put("workouts", { ...workout, workoutName: "LOCAL-NEWER" });
        return makeRes(200, { data: { ...workout, workoutName: "SERVER-STALE" } });
      }
      if (u.endsWith("/api/workouts/active")) {
        return makeRes(200, { data: { activeWorkoutId: "w1" } });
      }
      if (u.endsWith("/api/workouts")) return makeRes(200, { data: [workout] });
      if (u.includes("/api/exercises")) return makeRes(200, { data: [exercise] });
      return makeRes(200, { data: [] });
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
    });

    const w = result.current.workouts.find((x) => x.id === "w1");
    // Przestarzały payload serwera nie może nadpisać stanu lokalnego…
    expect(w?.workoutName).not.toBe("SERVER-STALE");
    // ...ani skasować optymistycznie dodanej serii.
    expect(w?.items[0].sets.length).toBe(1);
  });
});

// #507: a set just added disappeared when a refresh read the server's older answer over it.
describe("a refresh never hides a set just added (#507)", () => {
  const workout = {
    id: "w1", userId: "u1", status: "DRAFT", workoutDate: "2026-12-24T10:00:00.000Z", workoutName: "W",
    createdAt: "2026-12-24T10:00:00.000Z", updatedAt: "2026-12-24T10:00:00.000Z",
    items: [{ id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "e1", name: "Squat", muscleGroups: [] }, sets: [] }],
  };
  /** The list answers with `list()` the second time; the first time it is the plain workout. */
  const serve = (list: () => unknown, post: () => Promise<unknown> = async () => makeRes(201, { data: { id: "s-real" } })) => {
    let reads = 0;
    mockedFetch.mockImplementation(async (url: unknown, opts: unknown) => {
      const u = String(url);
      if ((opts as RequestInit | undefined)?.method === "POST") return post();
      if (u.endsWith("/api/workouts/active")) return makeRes(200, { data: { activeWorkoutId: "w1" } });
      if (u.endsWith("/api/workouts")) return reads++ === 0 ? makeRes(200, { data: [workout] }) : list();
      return makeRes(200, { data: [] });
    });
  };

  it("added while the answer is still downloading", async () => {
    let finishBody: () => void = () => {};
    const body = new Promise<void>((resolve) => (finishBody = resolve));
    let reading = false;
    // The headers are here, the history itself takes seconds on a weak connection.
    serve(() => ({ ...makeRes(200), json: async () => { reading = true; await body; return { data: [workout] }; } }));
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      const refresh = result.current.refetchAll();
      await waitFor(() => expect(reading).toBe(true));
      await result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
      finishBody();
      await refresh;
    });

    expect(result.current.workouts[0].items[0].sets).toHaveLength(1);
    expect((await localStore.getAll<typeof workout>("workouts"))[0].items[0].sets).toHaveLength(1);
  });

  it("the refresh starts while the set is still being sent", async () => {
    let finishPost: () => void = () => {};
    const sent = new Promise<void>((resolve) => (finishPost = resolve));
    serve(
      () => makeRes(200, { data: [workout] }),
      async () => { const over = trackWorkoutRequest(); await sent; over(); return makeRes(201, { data: { id: "s-real" } }); },
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      const adding = result.current.addSet("w1", "i1", { weight: 50, repetitions: 8, setNumber: 1 });
      await waitFor(() => expect(mockedFetch.mock.calls.some(([, o]) => (o as RequestInit | undefined)?.method === "POST")).toBe(true));
      await result.current.refetchAll();
      finishPost();
      await adding;
    });

    expect(result.current.workouts[0].items[0].sets).toHaveLength(1);
  });

  it("the screen still holds the temporary id of the exercise the server has just numbered", async () => {
    serve(() => makeRes(200, { data: [workout] }));
    await localStore.addIdMappings({ temp_item_1: "i1", temp_set_1: "s1" });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addSet("w1", "temp_item_1", { weight: 50, repetitions: 8, setNumber: 1 });
    });

    expect(result.current.workouts[0].items[0].sets).toHaveLength(1);
  });
});

describe("DataContext.skipPlanExercise rollback", () => {
  const workout = {
    id: "w1",
    userId: "u1",
    status: "DRAFT",
    workoutDate: new Date().toISOString(),
    workoutName: "W",
    gymName: null,
    location: null,
    workoutNotes: null,
    workoutPlanId: "p1",
    skippedPlanExerciseIds: [] as string[],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [],
  };

  it("rolls back only the failed skip, keeping a skip added meanwhile", async () => {
    let refuseFirst: (response: unknown) => void = () => {};
    const firstSkip = new Promise((resolve) => {
      refuseFirst = resolve;
    });

    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const init = opts as RequestInit | undefined;
      if (u.endsWith("/skip-plan-exercise") && init?.method === "POST") {
        const body = JSON.parse(init.body as string);
        // Pierwsze pominięcie wisi i ostatecznie failuje…
        if (body.exerciseId === "e1") return firstSkip;
        // ...drugie w tym czasie kończy się sukcesem.
        return Promise.resolve(makeRes(200, { data: {} }));
      }
      if (u.endsWith("/api/workouts/active")) {
        return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      }
      if (u.endsWith("/api/workouts")) {
        return Promise.resolve(makeRes(200, { data: [workout] }));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      const p1 = result.current.skipPlanExercise("w1", "e1");
      await result.current.skipPlanExercise("w1", "e2");
      refuseFirst(makeRes(400, { success: false }));
      await p1;
    });

    const skipped = result.current.workouts.find((w) => w.id === "w1")
      ?.skippedPlanExerciseIds;
    // Nieudana operacja cofa tylko siebie — nowsza zmiana użytkownika zostaje.
    expect(skipped).toEqual(["e2"]);
  });
});

describe("DataContext.addExerciseToWorkout", () => {
  const exercise = {
    id: "e1",
    name: "Squat",
    muscleGroups: [],
    description: undefined,
    photos: [],
    creator: { id: "u1", firstName: "T", lastName: "U", email: "t@e.com" },
  };
  const workout = {
    id: "w1",
    userId: "u1",
    status: "DRAFT",
    workoutDate: new Date().toISOString(),
    workoutName: "W",
    gymName: null,
    location: null,
    workoutNotes: null,
    workoutPlanId: null,
    skippedPlanExerciseIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [],
  };

  it("sends clientId matching the optimistic temp item id (backend idempotency)", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) {
        return Promise.resolve(makeRes(201, { data: { id: "item-real", sets: [] } }));
      }
      if (u.endsWith("/api/workouts/active")) {
        return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      }
      if (u.endsWith("/api/workouts/w1")) {
        return Promise.resolve(makeRes(200, { data: workout }));
      }
      if (u.endsWith("/api/workouts")) {
        return Promise.resolve(makeRes(200, { data: [workout] }));
      }
      if (u.includes("/api/exercises")) {
        return Promise.resolve(makeRes(200, { data: [exercise] }));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1");
    });

    const postCall = mockedFetch.mock.calls.find(
      ([url, opts]) =>
        String(url).endsWith("/api/workouts/w1/exercises") &&
        (opts as RequestInit | undefined)?.method === "POST",
    );
    const sentBody = JSON.parse((postCall?.[1] as RequestInit).body as string);
    expect(sentBody).toEqual({ exerciseId: "e1", clientId: expect.stringMatching(/^temp_item_/) });
  });

  it("a given place is shown at once and sent; without one the exercise goes after the highest place (#295)", async () => {
    const two = [{ ...exercise, id: "e2", name: "Bench" }, { ...exercise, id: "e3", name: "Row" }];
    const item = (id: string, e: typeof exercise, orderInWorkout: number) => ({ id, workoutId: "w1", exerciseId: e.id, orderInWorkout, notes: null, previousNote: null, exercise: e, sets: [] });
    const full = { ...workout, items: [item("i2", two[0]!, 2), item("i3", two[1]!, 3)] };
    let n = 0;
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      if ((opts as RequestInit | undefined)?.method === "POST") return Promise.resolve(makeRes(201, { data: { id: `real-${++n}`, sets: [] } }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: full }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [full] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise, ...two] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts[0]?.items).toHaveLength(2));
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1", undefined, null, 1);
      await result.current.addExerciseToWorkout("w1", "e1");
    });
    const bodies = mockedFetch.mock.calls.filter(([url, opts]) => String(url).endsWith("/api/workouts/w1/exercises") && (opts as RequestInit | undefined)?.method === "POST").map(([, opts]) => JSON.parse((opts as RequestInit).body as string).orderInWorkout);
    expect(bodies).toEqual([1, undefined]);
    expect(result.current.workouts[0]!.items.map((i) => i.orderInWorkout)).toEqual([2, 3, 1, 4]);
  });

  it("addExercisesToWorkout adds all at once, in order, and queues each with its own client id (ADR 076)", async () => {
    const second = { ...exercise, id: "e2", name: "Bench" };
    mockedFetch.mockImplementation((url: unknown) => {
      const u = String(url);
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: workout }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [workout] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise, second] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await act(async () => {
      await result.current.addExercisesToWorkout("w1", [{ exerciseId: "e2", supersetGroup: "g" }, { exerciseId: "gone" }, { exerciseId: "e1" }]);
    });
    expect(result.current.workouts[0].items.map((i) => [i.exerciseId, i.supersetGroup ?? null])).toEqual([["e2", "g"], ["e1", null]]);
    expect(mockedSync.queueOperation).not.toHaveBeenCalled();
    const [ops] = mockedSync.queueOperations.mock.calls[0] as [Array<{ endpoint: string; data: Record<string, unknown> }>];
    expect(ops.map((o) => [o.endpoint, o.data.exerciseId, o.data.supersetGroup])).toEqual([
      ["/api/workouts/w1/exercises", "e2", "g"],
      ["/api/workouts/w1/exercises", "e1", undefined],
    ]);
    expect(ops.map((o) => o.data.clientTempItemId)).toEqual(result.current.workouts[0].items.map((i) => i.id));
    expect(new Set(ops.map((o) => o.data.clientTempItemId)).size).toBe(2);
  });

  it("removing the item by its temp id after the server swapped it deletes it locally and on the server (ADR 014)", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) {
        const body = JSON.parse((opts as RequestInit).body as string);
        return Promise.resolve(makeRes(201, { data: { id: "item-real", clientId: body.clientId, workoutId: "w1", exerciseId: "e1", exercise, orderInWorkout: 0, sets: [] } }));
      }
      if (method === "DELETE") return Promise.resolve(makeRes(200, { data: null }));
      if (u.endsWith("/api/workouts/active")) {
        return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      }
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: workout }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [workout] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1");
    });
    const postCall = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith("/api/workouts/w1/exercises") && (opts as RequestInit | undefined)?.method === "POST");
    const tempId = JSON.parse((postCall?.[1] as RequestInit).body as string).clientId as string;
    await waitFor(() => expect(result.current.workouts[0].items.map((i) => i.id)).toEqual(["item-real"]));

    await act(async () => {
      await result.current.removeExerciseFromWorkout("w1", tempId);
    });

    expect(result.current.workouts[0].items).toEqual([]);
    expect(mockedFetch.mock.calls.some(([url, opts]) => String(url).endsWith("/api/workouts/items/item-real") && (opts as RequestInit | undefined)?.method === "DELETE")).toBe(true);
  });

  it("adds an item on a machine and changes the machine later, keeping the note (#304)", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) {
        return Promise.resolve(makeRes(201, { data: { id: "item-real", sets: [] } }));
      }
      if (method === "PATCH") return Promise.resolve(makeRes(200, { data: {} }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: workout }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [workout] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1", { gymMachineId: "m1", usualRatio: false });
    });
    const body = (method: string, suffix: string) => {
      const call = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith(suffix) && (opts as RequestInit | undefined)?.method === method);
      return JSON.parse((call?.[1] as RequestInit).body as string);
    };
    expect(body("POST", "/api/workouts/w1/exercises")).toEqual({ exerciseId: "e1", clientId: expect.stringMatching(/^temp_item_/), gymMachineId: "m1", usualRatio: false });
    await waitFor(() => expect(result.current.workouts[0].items[0]).toMatchObject({ id: "item-real", gymMachineId: "m1", usualRatio: false }));

    await act(async () => {
      await result.current.updateWorkoutItem("w1", "item-real", { notes: "wąsko" });
      // A wider object (a machine view) still sends and stores only the two machine fields.
      await result.current.setItemMachine("item-real", { gymMachineId: null, usualRatio: true, notes: "z widoku" } as never);
    });
    expect(body("PATCH", "/api/workouts/items/item-real")).toEqual({ notes: "wąsko" });
    const patches = mockedFetch.mock.calls.filter(([url, opts]) => String(url).endsWith("/api/workouts/items/item-real") && (opts as RequestInit | undefined)?.method === "PATCH");
    expect(JSON.parse((patches[1][1] as RequestInit).body as string)).toEqual({ gymMachineId: null, usualRatio: true });
    expect(result.current.workouts[0].items[0]).toMatchObject({ notes: "wąsko", gymMachineId: null, usualRatio: true });
    expect((await localStore.get<{ items: object[] }>("workouts", "w1"))?.items[0]).toMatchObject({ notes: "wąsko", gymMachineId: null, usualRatio: true });
  });

  it("an exercise added from a plan pair carries its superset group, and linking PATCHes just that field (#341)", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) return Promise.resolve(makeRes(201, { data: { id: "item-real", sets: [] } }));
      if (method === "PATCH") return Promise.resolve(makeRes(200, { data: {} }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: workout }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [workout] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1", undefined, "g1");
    });
    const post = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith("/api/workouts/w1/exercises") && (opts as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse((post?.[1] as RequestInit).body as string)).toMatchObject({ exerciseId: "e1", supersetGroup: "g1" });
    await waitFor(() => expect(result.current.workouts[0].items[0]).toMatchObject({ id: "item-real", supersetGroup: "g1" }));

    await act(async () => {
      await result.current.setItemsSuperset("w1", [{ itemId: "item-real", supersetGroup: null }]);
    });
    const patch = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith("/api/workouts/items/item-real") && (opts as RequestInit | undefined)?.method === "PATCH");
    expect(JSON.parse((patch?.[1] as RequestInit).body as string)).toEqual({ supersetGroup: null });
    expect(result.current.workouts[0].items[0].supersetGroup).toBeNull();
    expect((await localStore.get<{ items: object[] }>("workouts", "w1"))?.items[0]).toMatchObject({ supersetGroup: null });
  });

  it("linking stops and rejects when the server refuses an item, so the screen can show its error (#341)", async () => {
    const paired = { ...workout, items: ["i1", "i2"].map((id, n) => ({ ...(workout.items[0] as object), id, orderInWorkout: n + 1, supersetGroup: "g" })) };
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "PATCH") return Promise.resolve(makeRes(400, { error: "x" }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: paired }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [paired] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [exercise] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts[0]?.items.length).toBe(2));

    let error: unknown;
    await act(async () => {
      await result.current.setItemsSuperset("w1", [{ itemId: "i1", supersetGroup: null }, { itemId: "i2", supersetGroup: null }]).catch((e) => (error = e));
    });
    expect(error).toBeInstanceOf(Error);
    const patches = mockedFetch.mock.calls.filter(([, opts]) => (opts as RequestInit | undefined)?.method === "PATCH");
    expect(patches).toHaveLength(1);
    expect(result.current.workouts[0].items.map((i: { supersetGroup?: string | null }) => i.supersetGroup)).toEqual(["g", "g"]);
  });

  it("a machine-type exercise starts on the machine last used for it at the workout's gym (#304)", async () => {
    const cable = { ...exercise, equipment: "CABLE" };
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    const past = (id: string, date: string, gymMachineId: string | null) => ({
      ...workout,
      id,
      status: "COMPLETED",
      gymId: "g1",
      workoutDate: date,
      items: [{ id: `i-${id}`, workoutId: id, exerciseId: "e1", orderInWorkout: 1, gymMachineId, usualRatio: false, exercise: cable, sets: [], createdAt: date, updatedAt: date }],
    });
    const current = { ...workout, gymId: "g1" };
    const all = [past("old", day(9), null), past("last", day(2), "m1"), current];
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) return Promise.resolve(makeRes(201, { data: { id: "item-real", sets: [] } }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: current }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: all }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [cable] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(3));
    await localStore.put("gymMachines", { id: "m1", gymId: "g1", name: "Brama szeroka" });
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1");
    });
    const post = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith("/api/workouts/w1/exercises") && (opts as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse((post?.[1] as RequestInit).body as string)).toEqual({ exerciseId: "e1", clientId: expect.stringMatching(/^temp_item_/), gymMachineId: "m1", usualRatio: false });
  });

  it("on a fresh device the machines are fetched before the new item picks its machine (#304)", async () => {
    const cable = { ...exercise, equipment: "CABLE" };
    const date = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const last = { ...workout, id: "last", status: "COMPLETED", gymId: "g1", workoutDate: date, items: [{ id: "i-last", workoutId: "last", exerciseId: "e1", orderInWorkout: 1, gymMachineId: "m1", usualRatio: false, exercise: cable, sets: [], createdAt: date, updatedAt: date }] };
    const current = { ...workout, gymId: "g1" };
    // The first machines request (on start) is still empty, as before the first refresh lands.
    let machineCalls = 0;
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      const u = String(url);
      const method = (opts as RequestInit | undefined)?.method ?? "GET";
      if (method === "POST" && u.endsWith("/api/workouts/w1/exercises")) return Promise.resolve(makeRes(201, { data: { id: "item-real", sets: [] } }));
      if (u.endsWith("/api/gym-machines?ordinary=1")) return Promise.resolve(makeRes(200, { success: true, data: machineCalls++ ? [{ id: "m1", gymId: "g1", name: "Brama szeroka" }] : [] }));
      if (u.endsWith("/api/workouts/active")) return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
      if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: current }));
      if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [last, current] }));
      if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [cable] }));
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(2));
    await waitFor(() => expect(machineCalls).toBe(1));
    expect(await localStore.getAll("gymMachines")).toEqual([]);
    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1");
    });
    const post = mockedFetch.mock.calls.find(([url, opts]) => String(url).endsWith("/api/workouts/w1/exercises") && (opts as RequestInit | undefined)?.method === "POST");
    expect(JSON.parse((post?.[1] as RequestInit).body as string)).toMatchObject({ gymMachineId: "m1", usualRatio: false });
  });
});

// --- Reliability fixes ------------------------------------------------------

const draftWorkout = (overrides: Record<string, unknown> = {}) => ({
  id: "w1",
  userId: "u1",
  status: "DRAFT",
  workoutDate: new Date().toISOString(),
  workoutName: "W",
  gymName: null,
  location: null,
  workoutNotes: null,
  workoutPlanId: "p1",
  skippedPlanExerciseIds: [] as string[],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  items: [
    {
      id: "i1",
      workoutId: "w1",
      exerciseId: "e1",
      orderInWorkout: 1,
      notes: null,
      previousNote: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      exercise: { id: "e1", name: "Squat", muscleGroups: [], description: null, photos: [] },
      sets: [],
    },
  ],
  ...overrides,
});

const squat = {
  id: "e1",
  name: "Squat",
  muscleGroups: [],
  description: undefined,
  photos: [],
  creator: { id: "u1", firstName: "T", lastName: "U", email: "t@e.com" },
};

type Handler = (url: string, method: string, init?: RequestInit) => unknown;

// Server with one workout "w1"; `handler` may answer a request first
// (return undefined to fall through to the defaults).
const installServer = (workout: unknown, handler: Handler = () => undefined) => {
  mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
    const u = String(url);
    const init = opts as RequestInit | undefined;
    const method = init?.method ?? "GET";
    const handled = handler(u, method, init);
    if (handled !== undefined) return handled;
    if (u.endsWith("/api/workouts/active")) {
      return Promise.resolve(makeRes(200, { data: { activeWorkoutId: "w1" } }));
    }
    if (u.endsWith("/api/workouts/w1")) return Promise.resolve(makeRes(200, { data: workout }));
    if (u.endsWith("/api/workouts")) return Promise.resolve(makeRes(200, { data: [workout] }));
    if (u.includes("/api/exercises")) return Promise.resolve(makeRes(200, { data: [squat] }));
    return Promise.resolve(makeRes(200, { data: [] }));
  });
};

const setOnline = (value: boolean) =>
  Object.defineProperty(navigator, "onLine", { value, configurable: true });

const queuedOp = (overrides: Record<string, unknown> = {}) => ({
  type: "create" as const,
  entity: "set" as const,
  endpoint: "/api/workouts/items/i1/sets",
  method: "POST",
  timestamp: 1,
  retries: 0,
  ...overrides,
});

describe("DataContext refresh while a set is on its way (#507)", () => {
  it("keeps the set the server did not know yet", async () => {
    installServer(draftWorkout({ id: "w1", userId: "u1" }));
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    const server = mockedFetch.getMockImplementation() as (url: unknown, opts: unknown) => unknown;
    let saved = () => {};
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (!String(url).endsWith("/sets")) return server(url, opts);
      const over = trackWorkoutRequest(); // authFetch does it; it is a mock here
      return new Promise((resolve) => { saved = () => { over(); resolve(makeRes(201, { data: { id: "s1" } })); }; });
    });
    const itemId = result.current.workouts[0].items[0].id;
    let adding: Promise<unknown> = Promise.resolve();
    await act(async () => {
      adding = result.current.addSet("w1", itemId, { weight: 50, repetitions: 8, setNumber: 1 });
      await new Promise((r) => setTimeout(r, 20));
    });
    const sets = () => result.current.workouts[0].items[0].sets.length;
    const added = sets();
    expect(added).toBeGreaterThan(0);

    await act(async () => { await result.current.refetchAll(); });
    expect(sets()).toBe(added);
    await act(async () => { saved(); await adding; });
    expect(sets()).toBe(added);
  });
});

describe("DataContext start (#473)", () => {
  it("shows nothing until the first data of the device came (#504)", async () => {
    let answer = () => {};
    mockedFetch.mockImplementation(() => new Promise((resolve) => { const prev = answer; answer = () => { prev(); resolve(makeRes(200, { data: [] })); }; }));
    const { result } = renderHook(() => useData(), { wrapper });
    await waitFor(() => expect(mockedFetch).toHaveBeenCalled());
    expect(result.current.isLoading).toBe(true);
    await act(async () => answer());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it("fetches once, after the queue was sent, also when the profile is refreshed meanwhile", async () => {
    installServer(draftWorkout({ id: "w1", userId: "u1" }));
    await localStore.setLastSync(1); // not the first start on this device
    let queueSent = () => {};
    mockedSync.start.mockImplementationOnce(() => new Promise<void>((resolve) => { queueSent = resolve; }));
    const workoutGets = () => mockedFetch.mock.calls.filter(([url]) => String(url).endsWith("/api/workouts")).length;

    const { rerender } = await renderData();
    auth.user = { ...auth.user }; // the cached profile is followed by the one from the server
    rerender();
    await waitFor(() => expect(mockedSync.start).toHaveBeenCalled());
    expect(workoutGets()).toBe(0);

    await act(async () => queueSent());
    await waitFor(() => expect(workoutGets()).toBe(1));
    expect(mockedSync.start).toHaveBeenCalledTimes(1);
    expect(mockedSync.start).toHaveBeenCalledWith({ sendOnly: true });
  });
});

describe("DataContext cache ownership (previous user's data must not leak)", () => {
  const seedCache = async (ownerUserId: string | null, workoutUserId: string) => {
    await Promise.all([
      localStore.put("workouts", draftWorkout({ id: "w-old", userId: workoutUserId })),
      localStore.put("exercises", { id: "e-old" }),
      localStore.put("plans", { id: "p-old" }),
      localStore.addPendingSync(queuedOp()),
      localStore.addIdMappings({ temp_item_9: "i9" }),
    ]);
    if (ownerUserId) await localStore.setMetadata("ownerUserId", ownerUserId);
  };

  // Offline: nothing is refetched, so what the user sees is exactly the cache.
  const renderOffline = async () => {
    setOnline(false);
    try {
      return await renderData();
    } finally {
      setOnline(true);
    }
  };

  it("wipes every store, the queue and the id mappings when the cache belongs to another user, before the sync starts", async () => {
    await seedCache("someone-else", "someone-else");
    let queueAtSyncStart = -1;
    mockedSync.start.mockImplementation(() => {
      void localStore.getPendingSyncOperations().then((ops) => {
        queueAtSyncStart = ops.length;
      });
    });

    const { result } = await renderOffline();
    await waitFor(() => expect(mockedSync.start).toHaveBeenCalled());
    await waitFor(() => expect(queueAtSyncStart).toBe(0));

    expect(result.current.workouts).toEqual([]);
    expect(result.current.exercises).toEqual([]);
    expect(result.current.plans).toEqual([]);
    expect(await localStore.getPendingSyncOperations()).toEqual([]);
    expect(await localStore.getIdMappings()).toEqual({});
    expect(await localStore.getMetadata("ownerUserId")).toBe("u1");
  });

  it("keeps the cache and the offline queue when it belongs to the logged-in user (e.g. after a 401 + re-login)", async () => {
    await seedCache("u1", "u1");

    const { result } = await renderOffline();
    await waitFor(() => expect(mockedSync.start).toHaveBeenCalled());

    expect(result.current.workouts.map((w) => w.id)).toEqual(["w-old"]);
    expect((await localStore.getPendingSyncOperations()).length).toBe(1);
    expect(await localStore.getIdMappings()).toEqual({ temp_item_9: "i9" });
  });

  it("adopts a cache without an owner stamp (written by an older version) when its workouts are the user's", async () => {
    await seedCache(null, "u1");

    await renderOffline();
    await waitFor(() => expect(mockedSync.start).toHaveBeenCalled());

    expect((await localStore.getPendingSyncOperations()).length).toBe(1);
    expect(await localStore.getMetadata("ownerUserId")).toBe("u1");
  });

  it("wipes a cache without an owner stamp when its workouts belong to another user", async () => {
    await seedCache(null, "someone-else");

    const { result } = await renderOffline();
    await waitFor(() => expect(mockedSync.start).toHaveBeenCalled());

    expect(result.current.workouts).toEqual([]);
    expect(await localStore.getPendingSyncOperations()).toEqual([]);
  });
});

describe("DataContext.resetLocalCache (must not destroy unsynced work)", () => {
  it("refuses offline with a Polish message and clears nothing", async () => {
    installServer(draftWorkout());
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await localStore.addPendingSync(queuedOp());

    setOnline(false);
    try {
      await act(async () => {
        await expect(result.current.resetLocalCache()).rejects.toThrow(
          /Brak internetu/,
        );
      });
    } finally {
      setOnline(true);
    }

    expect(result.current.workouts.length).toBe(1);
    expect((await localStore.getAll("workouts")).length).toBe(1);
    expect((await localStore.getPendingSyncOperations()).length).toBe(1);
  });

  it("flushes the queue first and refuses, naming the count, when the flush did not empty it", async () => {
    installServer(draftWorkout());
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await localStore.addPendingSync(queuedOp());
    await localStore.addPendingSync(queuedOp());
    // syncNow is a no-op here: the queue stays as it was.

    await act(async () => {
      await expect(result.current.resetLocalCache()).rejects.toThrow(/oczekujące: 2/);
    });

    expect(mockedSync.syncNow).toHaveBeenCalledWith({ retryFailed: true });
    expect((await localStore.getPendingSyncOperations()).length).toBe(2);
    expect((await localStore.getAll("workouts")).length).toBe(1);
  });

  it("resets and refetches once the flush emptied the queue", async () => {
    installServer(draftWorkout());
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await localStore.addPendingSync(queuedOp());
    mockedSync.syncNow.mockImplementation(async () => {
      await localStore.clear("pendingSync");
    });

    await act(async () => {
      await result.current.resetLocalCache();
    });

    expect(await localStore.getPendingSyncOperations()).toEqual([]);
    expect(result.current.workouts.map((w) => w.id)).toEqual(["w1"]);
    // The fresh cache is stamped again, so the next load does not treat it as foreign.
    expect(await localStore.getMetadata("ownerUserId")).toBe("u1");
  });
});

describe("DataContext.skipPlanExercise queueing", () => {
  const skipOps = async () => (await queued()).filter((op) => op.endpoint.endsWith("/skip-plan-exercise"));
  const skipped = (result: { current: ReturnType<typeof useData> }) =>
    result.current.workouts.find((w) => w.id === "w1")?.skippedPlanExerciseIds;

  it("queues the skip when offline instead of keeping it local only", async () => {
    installServer(draftWorkout());
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    setOnline(false);
    try {
      await act(async () => {
        await result.current.skipPlanExercise("w1", "e1");
      });
    } finally {
      setOnline(true);
    }

    expect(await skipOps()).toEqual([
      expect.objectContaining({
        entity: "workout",
        workoutId: "w1",
        endpoint: "/api/workouts/w1/skip-plan-exercise",
        method: "POST",
        data: { exerciseId: "e1" },
      }),
    ]);
    expect(skipped(result)).toEqual(["e1"]);
  });

  it("queues the skip on a network error instead of rolling it back", async () => {
    installServer(draftWorkout(), (u, method) =>
      method === "POST" && u.endsWith("/skip-plan-exercise")
        ? Promise.reject(new TypeError("Failed to fetch"))
        : undefined,
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.skipPlanExercise("w1", "e1");
    });

    expect((await skipOps()).length).toBe(1);
    expect(skipped(result)).toEqual(["e1"]);
  });

  it("rolls the skip back when the server rejects it (response.ok is checked)", async () => {
    installServer(draftWorkout(), (u, method) =>
      method === "POST" && u.endsWith("/skip-plan-exercise")
        ? Promise.resolve(makeRes(400, { success: false }))
        : undefined,
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    await act(async () => {
      await result.current.skipPlanExercise("w1", "e1");
    });

    expect(await skipOps()).toEqual([]);
    expect(skipped(result)).toEqual([]);
  });
});

describe("DataContext.createWorkout idempotency", () => {
  it("sends the same clientId on the direct POST and on the queued fallback after a lost response", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      // The request may have reached the server; the response never arrives.
      if (isWorkoutPost(url, opts)) return Promise.reject(new TypeError("Request timed out"));
      return Promise.resolve(makeRes(200, { data: [] }));
    });
    const { result } = await renderData();

    await act(async () => {
      await result.current.createWorkout({ workoutName: "A" });
    });

    await waitFor(async () => expect(await queued()).toHaveLength(1));
    const postCall = await waitFor(() => {
      const call = mockedFetch.mock.calls.find(([url, opts]) => isWorkoutPost(url, opts));
      expect(call).toBeTruthy();
      return call;
    });
    const directBody = JSON.parse((postCall?.[1] as RequestInit).body as string);
    const create = (await queued()).find((op) => op.entity === "workout" && op.type === "create");

    expect(directBody.clientId).toMatch(/^temp_workout_/);
    expect((create?.data as { clientTempId: string }).clientTempId).toBe(directBody.clientId);
  });
});

describe("DataContext item-level 404 (item deleted in the other client)", () => {
  const serverWorkoutWithoutItem = draftWorkout({ items: [] });

  // The item is gone on the server: item requests 404, the workout GET returns it without the item.
  const installItemGone = () =>
    installServer(serverWorkoutWithoutItem, (u, method) => {
      if (method !== "GET" && (u.includes("/items/i1") || u.endsWith("/w1/exercises"))) {
        return Promise.resolve(makeRes(404, { success: false }));
      }
      return undefined;
    });

  const renderWithLocalItem = async () => {
    // Local cache still has the item; the initial refresh is skipped (offline).
    await localStore.put("workouts", draftWorkout());
    await localStore.put("exercises", squat);
    setOnline(false);
    let hook: Awaited<ReturnType<typeof renderData>>;
    try {
      hook = await renderData();
    } finally {
      setOnline(true);
    }
    expect(hook.result.current.workouts[0].items.length).toBe(1);
    return hook;
  };

  const expectReconciledNotPurged = async (
    result: { current: ReturnType<typeof useData> },
    messageSpy: ReturnType<typeof vi.fn>,
  ) => {
    const workout = result.current.workouts.find((w) => w.id === "w1");
    expect(workout).toBeTruthy();
    expect(workout?.items).toEqual([]);
    expect((await localStore.getAll("workouts")).length).toBe(1);
    expect(messageSpy).not.toHaveBeenCalled();
  };

  it("updateWorkoutItem 404 reconciles the workout instead of purging it", async () => {
    const messageSpy = vi.fn();
    subscribeToast(messageSpy);
    installItemGone();
    const { result } = await renderWithLocalItem();

    await act(async () => {
      await result.current.updateWorkoutItem("w1", "i1", { notes: "x" });
    });

    await expectReconciledNotPurged(result, messageSpy);
    vi.unstubAllGlobals();
  });

  it("removeExerciseFromWorkout 404 reconciles the workout instead of purging it", async () => {
    const messageSpy = vi.fn();
    subscribeToast(messageSpy);
    installItemGone();
    const { result } = await renderWithLocalItem();

    await act(async () => {
      await result.current.removeExerciseFromWorkout("w1", "i1");
    });

    await expectReconciledNotPurged(result, messageSpy);
    vi.unstubAllGlobals();
  });

  it("addExerciseToWorkout 404 drops the optimistic item and keeps the workout", async () => {
    const messageSpy = vi.fn();
    subscribeToast(messageSpy);
    installItemGone();
    const { result } = await renderWithLocalItem();

    await act(async () => {
      await result.current.addExerciseToWorkout("w1", "e1");
    });

    await expectReconciledNotPurged(result, messageSpy);
    vi.unstubAllGlobals();
  });
});

describe("DataContext.getWorkout id mapping", () => {
  it("resolves a temp workout id to the synced workout (the open workout screen keeps working)", async () => {
    await localStore.addIdMappings({ temp_workout_1: "w1" });
    installServer(draftWorkout());
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));

    expect(result.current.getWorkout("temp_workout_1")?.id).toBe("w1");
    expect(result.current.getWorkout("w1")?.id).toBe("w1");
    expect(result.current.getWorkout("temp_workout_unknown")).toBeUndefined();
  });

  it("completes and reopens the synced workout by its temp id: status and the active pointer follow, no queue (ADR 089)", async () => {
    await localStore.addIdMappings({ temp_workout_1: "w1" });
    installServer(draftWorkout(), (u, method, init) =>
      method === "PATCH" && u.endsWith("/api/workouts/w1") ? Promise.resolve(makeRes(200, { data: draftWorkout(JSON.parse(String(init?.body))) })) : undefined,
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.activeWorkoutId).toBe("w1"));

    await act(() => result.current.completeWorkout("temp_workout_1", 60));
    expect(result.current.getWorkout("w1")?.status).toBe("COMPLETED");
    expect(result.current.activeWorkoutId).toBeNull();

    await act(() => result.current.reopenWorkout("temp_workout_1"));
    expect(result.current.getWorkout("w1")?.status).toBe("DRAFT");
    expect(result.current.activeWorkoutId).toBe("w1");
    expect(await localStore.getActiveWorkoutId()).toBe("w1");
    expect(await queued()).toEqual([]);
  });

  it("reopening offline is queued and shown at once (ADR 089)", async () => {
    installServer(draftWorkout({ status: "COMPLETED" }), (u, method) =>
      method === "PATCH" ? Promise.reject(new TypeError("Failed to fetch")) : u.endsWith("/active") ? Promise.resolve(makeRes(200, { data: { activeWorkoutId: null } })) : undefined,
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await act(() => result.current.reopenWorkout("w1"));
    expect(result.current.workouts[0]?.status).toBe("DRAFT");
    expect(result.current.activeWorkoutId).toBe("w1");
    expect(await queued()).toEqual([expect.objectContaining({ method: "PATCH", endpoint: "/api/workouts/w1", data: { status: "DRAFT" } })]);
  });
});

describe("DataContext server refresh vs a rejected workout create", () => {
  it("keeps the offline workout (and keeps it active) while its create op is permanently failed", async () => {
    await localStore.put("workouts", draftWorkout({ id: "temp_workout_1", items: [] }));
    await localStore.setActiveWorkoutId("temp_workout_1");
    await localStore.addPendingSync(
      queuedOp({
        entity: "workout",
        endpoint: "/api/workouts",
        data: { workoutName: "W", clientTempId: "temp_workout_1" },
        permanentlyFailed: true,
      }),
    );
    mockedFetch.mockImplementation((url: unknown) => {
      const u = String(url);
      if (u.endsWith("/api/workouts/active")) {
        return Promise.resolve(makeRes(200, { data: { activeWorkoutId: null } }));
      }
      if (u.endsWith("/api/workouts")) {
        return Promise.resolve(makeRes(200, { data: [draftWorkout({ id: "w-server" })] }));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

    const { result } = await renderData();
    await waitFor(() =>
      expect(result.current.workouts.map((w) => w.id)).toEqual(["temp_workout_1", "w-server"]),
    );

    expect(result.current.activeWorkoutId).toBe("temp_workout_1");
    expect((await localStore.getAll<{ id: string }>("workouts")).map((w) => w.id).sort()).toEqual([
      "temp_workout_1",
      "w-server",
    ]);
    expect(await localStore.getActiveWorkoutId()).toBe("temp_workout_1");
  });
});


describe("DataContext shows the server's own rejection reason (#191)", () => {
  const reject = (method: string, pathEnd: string, error: string) =>
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if (String(url).endsWith(pathEnd) && (opts as RequestInit | undefined)?.method === method) {
        return Promise.resolve(makeRes(400, { success: false, error: "Validation failed", details: [{ message: error }] }));
      }
      return Promise.resolve(makeRes(200, { data: [] }));
    });

  it("createExercise throws the first validation detail", async () => {
    reject("POST", "/api/exercises", "Nazwa ćwiczenia jest za długa");
    const { result } = await renderData();
    await expect(result.current.createExercise({ name: "x", muscleGroups: ["CHEST"] })).rejects.toThrow("Nazwa ćwiczenia jest za długa");
  });

  it("updateExercise throws the server error text, falling back to the generic one", async () => {
    reject("PATCH", "/api/exercises/e1", "Możesz edytować tylko własne ćwiczenia");
    const { result } = await renderData();
    await expect(result.current.updateExercise("e1", { name: "y" })).rejects.toThrow("Możesz edytować tylko własne ćwiczenia");

    mockedFetch.mockImplementation((_url: unknown, opts: unknown) =>
      Promise.resolve((opts as RequestInit | undefined)?.method === "PATCH" ? makeRes(500, null) : makeRes(200, { data: [] })),
    );
    await expect(result.current.updateExercise("e1", { name: "y" })).rejects.toThrow("Nie udało się zapisać ćwiczenia");
  });

  it("a corrected start is sent as startedAt and kept as the workout's start", async () => {
    mockedFetch.mockImplementation((url: unknown, opts: unknown) => {
      if ((opts as RequestInit | undefined)?.method === "PATCH") return Promise.reject(new TypeError("Failed to fetch"));
      const list = String(url).includes("/api/workouts") && !String(url).includes("stats") && !String(url).includes("active");
      return Promise.resolve(makeRes(200, { data: list ? [{ id: "w1", userId: "u1", workoutDate: "2026-01-01T10:00:00.000Z", status: "COMPLETED", items: [], createdAt: "2026-01-01T10:00:00.000Z", updatedAt: "2026-01-01T10:00:00.000Z" }] : [] }));
    });
    const { result } = await renderData();
    await act(() => result.current.updateWorkout("w1", { startedAt: "2026-01-01T09:30:00.000Z" }));
    expect(result.current.getWorkout("w1")).toMatchObject({ createdAt: "2026-01-01T09:30:00.000Z" });
    expect(result.current.getWorkout("w1")).not.toHaveProperty("startedAt");
    expect((await queued())[0]?.data).toEqual({ startedAt: "2026-01-01T09:30:00.000Z" });
  });

  it("updateWorkout throws the first validation detail", async () => {
    reject("PATCH", "/api/workouts/w1", "Nieprawidłowa nazwa treningu");
    const { result } = await renderData();
    await expect(result.current.updateWorkout("w1", { workoutName: "" })).rejects.toThrow("Nieprawidłowa nazwa treningu");
  });
});

describe("DataContext.updateExercise keeps the workout copies current (body maps)", () => {
  it("offline: new main/secondary groups reach the exercise inside workouts, in memory and on the device", async () => {
    installServer(draftWorkout(), (u, method) =>
      method === "PATCH" && u.includes("/api/exercises/") ? Promise.reject(new TypeError("Failed to fetch")) : undefined,
    );
    const { result } = await renderData();
    await waitFor(() => expect(result.current.workouts.length).toBe(1));
    await waitFor(() => expect(result.current.exercises.length).toBe(1));

    setOnline(false);
    try {
      await act(async () => {
        await result.current.updateExercise("e1", { muscleGroups: ["QUADS", "GLUTES"], primaryMuscleGroups: ["GLUTES"] });
      });
    } finally {
      setOnline(true);
    }

    const copy = result.current.workouts[0].items[0].exercise;
    expect(copy).toMatchObject({ muscleGroups: ["QUADS", "GLUTES"], primaryMuscleGroups: ["GLUTES"] });
    await waitFor(async () => {
      const stored = await localStore.get<{ items: { exercise: { primaryMuscleGroups?: string[] } }[] }>("workouts", "w1");
      expect(stored?.items[0].exercise.primaryMuscleGroups).toEqual(["GLUTES"]);
    });
  });
});

describe("DataContext.updatePlan asks when the plan changed meanwhile (ADR 182)", () => {
  const plan = (over: Partial<WorkoutPlan> = {}) =>
    ({ id: "p1", name: "Plan A", creatorUserId: "u1", items: [], updatedAt: "2027-01-02T10:00:00.000Z", ...over }) as unknown as WorkoutPlan;

  /** A server holding `current`; it checks the time the edit started from, like the real one. */
  const withPlan = async (current: WorkoutPlan) => {
    const puts: Record<string, unknown>[] = [];
    mockedFetch.mockImplementation(async (url: string, options?: RequestInit) => {
      if (options?.method === "PUT") {
        const body = JSON.parse(options.body as string) as Record<string, unknown>;
        puts.push(body);
        if (body.expectedUpdatedAt && body.expectedUpdatedAt !== current.updatedAt) return makeRes(409, { error: "Plan zmienił się w trakcie edycji" });
        return makeRes(200, { data: { ...current, ...body } });
      }
      return makeRes(200, { data: url.endsWith("/api/plans/p1") ? current : url.includes("tab=mine") ? [plan()] : [] });
    });
    const { result } = await renderData();
    await waitFor(() => expect(result.current.plans).toHaveLength(1));
    return { result, puts };
  };

  it("another content: nothing is saved, and the plan on the device is the new one", async () => {
    const now = plan({ name: "Plan trenera", updatedAt: "2027-01-02T11:00:00.000Z" });
    const { result, puts } = await withPlan(now);
    const error = await act(() => result.current.updatePlan("p1", { name: "Moja" }, plan()).catch((e: unknown) => e));
    expect(error).toBeInstanceOf(PlanChangedError);
    expect(puts).toHaveLength(1);
    expect(result.current.plans[0]!.name).toBe("Plan trenera");
    await act(() => result.current.updatePlan("p1", { name: "Moja" }, now));
    expect(result.current.plans[0]!.name).toBe("Moja");
  });

  it("only its place among the days changed: saved without a question", async () => {
    const { result, puts } = await withPlan(plan({ dayOrder: 2, updatedAt: "2027-01-02T11:00:00.000Z" }));
    await act(() => result.current.updatePlan("p1", { name: "Moja" }, plan()));
    expect(puts.map((b) => b.expectedUpdatedAt)).toEqual(["2027-01-02T10:00:00.000Z", "2027-01-02T11:00:00.000Z"]);
  });
});
