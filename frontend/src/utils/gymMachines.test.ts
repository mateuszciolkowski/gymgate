// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest, OfflineError } from "./account";
import { addGymMachine, deleteGymMachine, machineGymMap, refreshGymMachines, updateGymMachine } from "./gymMachines";
import { localStore } from "./localStore";
import { syncManager } from "./syncManager";

vi.mock("./account", async (load) => ({ ...(await load<typeof import("./account")>()), apiRequest: vi.fn() }));

const request = vi.mocked(apiRequest);
const machine = (id: string, name = `M ${id}`, gymId = "g1") => ({ id, userId: "u", gymId, name, createdAt: "", updatedAt: "" });

describe("gym machines (#304)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    request.mockReset();
    vi.spyOn(localStore, "put").mockResolvedValue();
    vi.spyOn(localStore, "replaceAll").mockResolvedValue();
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([]);
    vi.spyOn(syncManager, "queueOperation").mockResolvedValue(undefined as never);
  });

  it("adds a machine offline: trimmed, usable at once, queued under the same id", async () => {
    request.mockRejectedValue(new OfflineError());
    const m = await addGymMachine({ gymId: "g1", name: " Brama wąska " });
    expect(m).toMatchObject({ gymId: "g1", name: "Brama wąska" });
    expect(localStore.put).toHaveBeenCalledWith("gymMachines", m);
    expect(syncManager.queueOperation).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "gymMachine", method: "POST", endpoint: "/api/gym-machines", data: { id: m.id, gymId: "g1", name: "Brama wąska" } }),
    );
  });

  it("refuses an empty or too long name, and keeps nothing when the server refuses", async () => {
    await expect(addGymMachine({ gymId: "g1", name: "  " })).rejects.toThrow("Nazwa jest wymagana");
    await expect(updateGymMachine("m1", { name: "x".repeat(41) })).rejects.toThrow("40");
    request.mockRejectedValue(new Error("Nie znaleziono siłowni"));
    await expect(addGymMachine({ gymId: "g1", name: "X" })).rejects.toThrow("Nie znaleziono siłowni");
    expect(localStore.put).not.toHaveBeenCalled();
    expect(syncManager.queueOperation).not.toHaveBeenCalled();
  });

  it("renames offline: local row changed, PATCH queued", async () => {
    vi.spyOn(localStore, "get").mockResolvedValue(machine("m1", "Stara"));
    request.mockRejectedValue(new OfflineError());
    await updateGymMachine("m1", { name: "Nowa" });
    expect(localStore.put).toHaveBeenCalledWith("gymMachines", expect.objectContaining({ id: "m1", name: "Nowa" }));
    expect(syncManager.queueOperation).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "gymMachine", method: "PATCH", endpoint: "/api/gym-machines/m1", data: { name: "Nowa" } }),
    );
  });

  it("deletes a machine and unlinks it from cached workout items, offline too", async () => {
    const remove = vi.spyOn(localStore, "delete").mockResolvedValue();
    const items = [
      { id: "i1", gymMachineId: "m1", usualRatio: false },
      { id: "i2", gymMachineId: "m2", usualRatio: false },
    ];
    vi.spyOn(localStore, "getAll").mockResolvedValue([
      { id: "w1", items },
      { id: "w2", items: [{ id: "i3", gymMachineId: null }] },
    ]);
    request.mockRejectedValue(new OfflineError());
    await deleteGymMachine("m1");
    expect(remove).toHaveBeenCalledWith("gymMachines", "m1");
    expect(localStore.put).toHaveBeenCalledTimes(1);
    expect(localStore.put).toHaveBeenCalledWith("workouts", { id: "w1", items: [{ ...items[0], gymMachineId: null }, items[1]] });
    expect(syncManager.queueOperation).toHaveBeenCalledWith(expect.objectContaining({ entity: "gymMachine", method: "DELETE", endpoint: "/api/gym-machines/m1" }));
  });

  it("a delete the server no longer knows counts as done", async () => {
    vi.spyOn(localStore, "delete").mockResolvedValue();
    vi.spyOn(localStore, "getAll").mockResolvedValue([]);
    const { ApiResponseError } = await import("./account");
    request.mockRejectedValue(new ApiResponseError("Nie znaleziono", 404));
    await expect(deleteGymMachine("m1")).resolves.toBeUndefined();
    expect(syncManager.queueOperation).not.toHaveBeenCalled();
  });

  it("an offline-made machine is sent before its delete online, so a refresh does not bring it back", async () => {
    vi.spyOn(localStore, "delete").mockResolvedValue();
    vi.spyOn(localStore, "getAll").mockResolvedValue([]);
    const created = { id: "m-new", gymId: "g1", name: "Nowa" };
    let queue = [{ entity: "gymMachine", method: "POST", endpoint: "/api/gym-machines", data: created }] as never[];
    vi.spyOn(localStore, "getPendingSyncOperations").mockImplementation(async () => queue);
    const calls: string[] = [];
    request.mockImplementation(async (url: string, method: string) => {
      calls.push(`${method} ${url}`);
      return (method === "GET" ? [] : undefined) as never;
    });
    vi.spyOn(syncManager, "syncNow").mockImplementation(async () => {
      for (const op of queue as Array<{ method: string; endpoint: string; data?: object }>) await apiRequest(op.endpoint, op.method as never, op.data);
      queue = [];
    });
    await deleteGymMachine("m-new");
    expect(calls).toEqual(["POST /api/gym-machines", expect.stringMatching(/^DELETE .*\/api\/gym-machines\/m-new$/)]);
    expect(await refreshGymMachines()).toBe(true);
    expect(localStore.replaceAll).toHaveBeenCalledWith("gymMachines", []);
  });

  it("an offline-made machine is sent before its rename online", async () => {
    vi.spyOn(localStore, "get").mockResolvedValue(machine("m-new", "Stara"));
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([
      { entity: "gymMachine", method: "POST", endpoint: "/api/gym-machines", data: { id: "m-new" } } as never,
    ]);
    const sync = vi.spyOn(syncManager, "syncNow").mockResolvedValue(undefined as never);
    request.mockResolvedValue(undefined as never);
    await updateGymMachine("m-new", { name: "Nowa" });
    expect(sync.mock.invocationCallOrder[0]).toBeLessThan(request.mock.invocationCallOrder[0]);
  });

  it("a refresh replays the queue: queued creates kept once, renames applied, deletes dropped", async () => {
    request.mockResolvedValue([machine("a"), machine("b"), machine("c")]);
    const op = (method: string, endpoint: string, data?: object, entity = "gymMachine") => ({ entity, method, endpoint, data }) as never;
    vi.spyOn(localStore, "getPendingSyncOperations").mockResolvedValue([
      op("POST", "/api/gym-machines", machine("a")),
      op("POST", "/api/gym-machines", machine("new")),
      op("PATCH", "/api/gym-machines/b", { name: "B2" }),
      op("DELETE", "/api/gym-machines/c"),
      op("POST", "/api/gyms", { id: "g" }, "gym"),
    ]);
    expect(await refreshGymMachines()).toBe(true);
    expect(localStore.replaceAll).toHaveBeenCalledWith("gymMachines", [machine("a"), { ...machine("b"), name: "B2" }, machine("new")]);
  });

  it("maps each machine to its gym", () => {
    expect(machineGymMap([machine("a", "A", "g1"), machine("b", "B", "g2")])).toEqual({ a: "g1", b: "g2" });
  });
});
