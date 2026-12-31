import { beforeEach, expect, it, vi } from "vitest";

/** An unnamed machine takes a ready one by itself (ADR 168). */
const world = vi.hoisted(() => ({ ready: [] as unknown[], server: [] as { gymId: string }[], rows: [] as unknown[], oldPhoto: null as string | null, flags: new Set<string>(), posts: [] as Record<string, unknown>[] }));
vi.mock("./account", async (load) => ({
  ...(await load<typeof import("./account")>()),
  apiRequest: vi.fn(async (url: string, method: string, body?: Record<string, unknown>) => {
    if (method === "POST") return world.posts.push(body!), body;
    return url.includes("/shared") ? world.ready : world.server;
  }),
}));
vi.mock("./gymPhoto", () => ({ loadGymPhoto: async () => world.oldPhoto }));
vi.mock("./gyms", () => ({ sendQueuedGym: async () => {} }));
vi.mock("./syncManager", () => ({ syncManager: {} }));
vi.mock("./progressionStore", () => ({ loadDeviceFlag: (k: string) => world.flags.has(k), saveDeviceFlag: (k: string) => world.flags.add(k) }));
vi.mock("./localStore", () => ({
  localStore: {
    getPendingSyncOperations: async () => [],
    replaceAll: async (_: string, rows: unknown[]) => void (world.rows = rows),
    getAll: async () => world.rows,
    put: async (_: string, row: unknown) => void world.rows.push(row),
  },
}));
import { keepUnnamed, nameByReady } from "./gymMachines";

const face = { id: "face", name: "Face pulls", equipment: "CABLE" };
const ready = (id: string) => ({ id, gymId: "g", name: `Brama ${id}`, station: "cable", exerciseIds: [], thumb: "t" });
beforeEach(() => {
  vi.stubGlobal("navigator", { onLine: true });
  Object.assign(world, { ready: [ready("a"), ready("b")], server: [], rows: [], oldPhoto: null, posts: [] });
  world.flags.clear();
});

it("first time at the gym: the most picked one, once", async () => {
  await Promise.all([nameByReady("g", face, false), nameByReady("g", face, false)]);
  expect(world.posts).toMatchObject([{ gymId: "g", name: "Brama a", ordinary: true, sharedId: "a", station: "cable" }]);
});

it("leaves it alone with results and several to choose from, an own photo, a machine from another device or a removed name", async () => {
  expect(await nameByReady("g", face, true)).toHaveLength(2); // the card asks which one (ADR 169)
  world.ready = [ready("a")];
  world.oldPhoto = "mine";
  await nameByReady("g", face, true);
  world.server = [{ gymId: "g" }];
  await nameByReady("g", face, false);
  world.server = [];
  keepUnnamed("g", "cable");
  expect(await nameByReady("g", face, false)).toEqual([]);
  expect(world.posts).toEqual([]);
});
