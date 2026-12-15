// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, OfflineError } from "./account";
import { addGym, GYMS_REFRESH_TTL_MS, recentGymIds, refreshGyms, refreshGymsIfStale, sendQueuedGym } from "./gyms";
import { localStore } from "./localStore";
import { syncManager } from "./syncManager";

vi.mock("./account", async (load) => ({ ...(await load<typeof import("./account")>()), apiRequest: vi.fn() }));

const request = vi.mocked(apiRequest);

describe("gyms", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    request.mockReset();
    vi.spyOn(localStore, "put").mockResolvedValue();
    vi.spyOn(localStore, "replaceAll").mockResolvedValue();
    vi.spyOn(syncManager, "queueOperation").mockResolvedValue(undefined as never);
  });

  it("adds a gym offline: usable at once, queued under the same id", async () => {
    request.mockRejectedValue(new OfflineError());
    const gym = await addGym({ name: "Garaż" });
    expect(localStore.put).toHaveBeenCalledWith("gyms", gym);
    expect(syncManager.queueOperation).toHaveBeenCalledWith(expect.objectContaining({ entity: "gym", method: "POST", data: { id: gym.id, name: "Garaż" } }));
  });

  it("keeps nothing when the server refuses the gym", async () => {
    request.mockRejectedValue(new Error("Brak uprawnień"));
    await expect(addGym({ name: "X", isGlobal: true })).rejects.toThrow("Brak uprawnień");
    expect(localStore.put).not.toHaveBeenCalled();
    expect(syncManager.queueOperation).not.toHaveBeenCalled();
  });

  it("a refresh keeps gyms still waiting in the queue, once", async () => {
    request.mockResolvedValue([{ id: "a", name: "A" }]);
    const op = (data: object, entity: string) => ({ entity, data }) as never;
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([op({ id: "a", name: "A" }, "gym"), op({ id: "b", name: "B" }, "gym"), op({ id: "c" }, "set")]);
    await refreshGyms();
    expect(localStore.replaceAll).toHaveBeenCalledWith("gyms", [{ id: "a", name: "A" }, { id: "b", name: "B" }]);
  });

  it("recent gyms: newest workout first, each once", () => {
    expect(
      recentGymIds([
        { gymId: "a", workoutDate: "2026-12-01" },
        { gymId: "b", workoutDate: "2026-12-03" },
        { gymId: null, workoutDate: "2026-12-04" },
        { gymId: "a", workoutDate: "2026-12-02" },
      ]),
    ).toEqual(["b", "a"]);
  });

  it("sends the queue before a direct call that links a gym still waiting in it, and only then", async () => {
    const sync = vi.spyOn(syncManager, "syncNow").mockResolvedValue(undefined as never);
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([{ entity: "gym", data: { id: "g-new" } } as never]);
    await sendQueuedGym("g-other");
    await sendQueuedGym(null);
    expect(sync).not.toHaveBeenCalled();
    await sendQueuedGym("g-new");
    expect(sync).toHaveBeenCalledOnce();
  });

  it("refreshes on the first call, then at most once per TTL, and retries after a failure", async () => {
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([]);
    request.mockResolvedValue([]);
    const t0 = 1_000_000_000_000;
    await refreshGymsIfStale(t0);
    await refreshGymsIfStale(t0 + GYMS_REFRESH_TTL_MS - 1);
    expect(request).toHaveBeenCalledTimes(1);

    request.mockRejectedValueOnce(new Error("500"));
    await refreshGymsIfStale(t0 + GYMS_REFRESH_TTL_MS);
    await refreshGymsIfStale(t0 + GYMS_REFRESH_TTL_MS + 1);
    expect(request).toHaveBeenCalledTimes(3);
    await refreshGymsIfStale(t0 + GYMS_REFRESH_TTL_MS + 2);
    expect(request).toHaveBeenCalledTimes(3);
  });
});
