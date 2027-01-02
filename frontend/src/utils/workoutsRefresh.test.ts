import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localStore } from "./localStore";
import { asStored, refreshedWorkouts } from "./workoutsRefresh";

const { authFetch } = vi.hoisted(() => ({ authFetch: vi.fn() }));
vi.mock("./auth", () => ({ authFetch, getAuthHeaders: () => ({}) }));

const json = (status: number, data: unknown) => ({ ok: status < 400, status, json: async () => ({ data }) });
const sent = () => JSON.parse(authFetch.mock.calls[0]![1].body).known;
const a = { id: "a", workoutName: "A", serverVersion: "v1" };
const b = { id: "b", workoutName: "B", serverVersion: "v1" };

describe("refreshedWorkouts (#585)", () => {
  beforeEach(async () => {
    authFetch.mockReset();
    await localStore.replaceAll("workouts", [a, b]);
  });

  it("downloads the changed ones and keeps the rest, in the server's order, without the deleted", async () => {
    const c = { id: "c", serverVersion: "v1" };
    authFetch.mockResolvedValueOnce(json(200, { ids: ["c", "a"], changed: [c] }));
    expect(await refreshedWorkouts()).toEqual([c, a]);
    expect(sent()).toEqual({ a: "v1", b: "v1" });
    expect(authFetch).toHaveBeenCalledTimes(1);
  });

  it("writes only what the answer changed, and deletes what is gone", async () => {
    const c = { id: "c", serverVersion: "v1" };
    const b2 = { ...b, workoutName: "B2", serverVersion: "v2" };
    await localStore.put("workouts", c);
    authFetch.mockResolvedValueOnce(json(200, { ids: ["a", "b"], changed: [b2] }));
    const answer = (await refreshedWorkouts<typeof a>())!;
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    await localStore.replaceWorkouts(answer, asStored);
    expect(put.mock.calls.map(([row]) => row.id)).toEqual(["b"]);
    put.mockRestore();
    expect(await localStore.getAll("workouts")).toEqual([a, b2]);
  });

  it("a workout changed on this device is asked for again", async () => {
    await localStore.put("workouts", { ...a, workoutName: "changed" });
    await localStore.saveChange([], { workout: { ...b, workoutName: "changed" } as never });
    authFetch.mockResolvedValueOnce(json(200, { ids: ["a", "b"], changed: [a, b] }));
    expect(await refreshedWorkouts()).toEqual([a, b]);
    expect(sent()).toEqual({});
  });

  it("takes the whole list from an older server, and null when there is no connection", async () => {
    authFetch.mockResolvedValueOnce(json(404, null)).mockResolvedValueOnce(json(200, [a]));
    expect(await refreshedWorkouts()).toEqual([a]);
    authFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await refreshedWorkouts()).toBeNull();
  });
});
