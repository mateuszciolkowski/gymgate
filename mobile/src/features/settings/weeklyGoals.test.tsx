import { fireEvent, screen } from "@testing-library/react-native";
import { getProfile, saveProfile, setWeeklyGoals } from "@/db/repositories";
import { outbox, syncState } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { applyPull } from "@/sync/apply";
import { operationSchema } from "@/sync/wireFixture";
import { renderThemed } from "@/ui/testUtils";
import { adoptDeviceGoals } from "./adoptDeviceGoals";
import { setProgressionStore } from "./progressionStore";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null })); // native map
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));

/** Weekly goals on the account (ADR 022). */
describe("weekly goals", () => {
  const data = new Map<string, string>();
  const goalOps = () => outboxOps(mockWorld.ctx.db).filter((o) => o.type === "profile.setWeeklyGoals");
  const pulled = () => mockWorld.ctx.db.insert(syncState).values({ id: 1, cursor: "1" }).onConflictDoUpdate({ target: syncState.id, set: { cursor: "1" } }).run();
  beforeEach(() => {
    data.clear();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    mockWorld.ctx = setupWorld().ctx;
  });
  afterEach(() => setProgressionStore(null));

  it("defaults to 1; picking 3 is saved on the account and sent by sync", async () => {
    await renderThemed(<TrainingSettingsScreen part="goal" />);
    expect(screen.getByText("1 trening w tygodniu")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("settings-weekly-goal"));
    await fireEvent.press(screen.getByTestId("weekly-goal-3"));
    expect(screen.getByText("3 treningi w tygodniu")).toBeOnTheScreen();
    expect(getProfile(mockWorld.ctx.db)?.weeklyGoals).toEqual([{ week: 0, goal: 1 }, { week: expect.any(Number), goal: 3 }]);
    expect(goalOps()).toHaveLength(1);
    expect(operationSchema.safeParse({ ...goalOps()[0], id: "7b0e8a52-3f0c-4c7e-9a55-0d6c7c1b2a11" }).error).toBeUndefined();
  });

  it("the goal kept on the device moves to the account once, only after a finished pull", () => {
    data.set("gymgate-weekly-goal", "2");
    expect(adoptDeviceGoals(mockWorld.ctx)).toBe(false);
    pulled();
    expect(adoptDeviceGoals(mockWorld.ctx)).toBe(true);
    expect(adoptDeviceGoals(mockWorld.ctx)).toBe(false);
    expect(goalOps()).toMatchObject([{ id: "u1", weeklyGoals: [{ week: 0, goal: 2 }] }]);
  });

  it("a goal already on the account wins over the one on the device", () => {
    data.set("gymgate-weekly-goal", "2");
    setWeeklyGoals(mockWorld.ctx, [{ week: 0, goal: 4 }]);
    pulled();
    expect(adoptDeviceGoals(mockWorld.ctx)).toBe(false);
    expect(getProfile(mockWorld.ctx.db)?.weeklyGoals).toEqual([{ week: 0, goal: 4 }]);
    expect(data.get("gymgate-weekly-goal")).toBe("");
  });

  it("pull: an unsent goal wins; a login or an older server without the field keeps it", () => {
    const { ctx } = mockWorld;
    const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false };
    const pull = (goal: number) =>
      applyPull(ctx.db, {
        cursor: "2", hasMore: false, resyncRequired: false, deletes: [],
        upserts: { workouts: [], workoutItems: [], workoutSets: [], exercises: [], plans: [], pendingNotes: [], profile: { ...me, activeWorkoutId: null, weeklyGoals: [{ week: 0, goal }] } },
      } as never);
    const goal = () => getProfile(ctx.db)?.weeklyGoals?.[0]?.goal;
    setWeeklyGoals(ctx, [{ week: 0, goal: 2 }]);
    pull(5);
    expect(goal()).toBe(2);
    ctx.db.delete(outbox).run();
    saveProfile(ctx.db, me);
    expect(goal()).toBe(2);
    pull(5);
    expect(goal()).toBe(5);
  });
});
