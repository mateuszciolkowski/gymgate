import { fireEvent, screen } from "@testing-library/react-native";
import { createGym, createWorkout, workoutGyms } from "@/db/repositories";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { TypedGymsRow } from "./TypedGymsRow";

jest.mock("expo-location", () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn() }));
jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null })); // native map
let mockWorld: { db: Db; ctx: Ctx };
jest.mock("@/providers", () => ({
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.db),
  useSync: () => ({ offline: false }),
  useAction: () => (fn: (ctx: Ctx) => unknown) => fn(mockWorld.ctx),
}));

describe("typed gym names (#633)", () => {
  beforeEach(() => {
    mockWorld = setupWorld();
  });

  it("links every workout of a typed name to the picked gym, and no other", async () => {
    const { ctx, db } = mockWorld;
    const gym = createGym(ctx, { name: "Just GYM", street: "Rewolucji 1905 r. 45" });
    const typed = ["Just Gym Rewolucji", "just gym rewolucji"].map((gymName) => createWorkout(ctx, { gymId: null, gymName }).id);
    const other = createWorkout(ctx, { gymId: null, gymName: "Nad rzeką" }).id;
    const sent = outboxOps(db).length;
    await renderThemed(<TypedGymsRow />);
    await fireEvent.press(screen.getByTestId("settings-typed-gyms"));
    await fireEvent.press(screen.getByTestId("typed-gym-0"));
    await fireEvent.changeText(screen.getByTestId("gym-search"), "rewolucji");
    await fireEvent.press(screen.getByTestId(`gym-${gym.id}`));
    const byId = Object.fromEntries(workoutGyms(db).map((w) => [w.id, w]));
    for (const id of typed) expect(byId[id]).toMatchObject({ gymId: gym.id, gymName: "Just GYM" });
    expect(byId[other]).toMatchObject({ gymId: null, gymName: "Nad rzeką" });
    expect(outboxOps(db).slice(sent).map((o) => o.type)).toEqual(["workout.update", "workout.update"]);
  });

  it("is hidden when no workout has a typed name", async () => {
    createWorkout(mockWorld.ctx, {});
    await renderThemed(<TypedGymsRow />);
    expect(screen.queryByTestId("settings-typed-gyms")).toBeNull();
  });
});
