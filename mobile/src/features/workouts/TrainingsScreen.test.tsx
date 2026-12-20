import { fireEvent, screen } from "@testing-library/react-native";
import { getProfile, listPlans, listWorkouts, setBodyWeight } from "@/db/repositories";
import { planItems, plans } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { TrainingsScreen } from "./TrainingsScreen";

jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }), useIsFocused: () => true }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));
const mockBuiltin: { plans: unknown[] } = { plans: [] };
jest.mock("./queries", () => ({ useTrainings: () => ({ workouts: [], goals: null, builtinPlans: mockBuiltin.plans }) }));

const log = () => getProfile(mockWorld.ctx.db)?.bodyWeights;
const tile = () => screen.getByTestId("summary-stat-bodyWeight");
let kv: Map<string, string>;

/** The "Waga" tile of the summary card on Treningi (ADR 038, 053). */
describe("TrainingsScreen: Waga tile", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12) });
    mockWorld.ctx = setupWorld().ctx;
    kv = new Map([["gymgate-weight-button", "1"]]);
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setProgressionStore(null));

  it("is the third tile; the separate button and the yearly tile are gone", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.getAllByTestId(/^summary-stat-/).map((el) => el.props.testID)).toEqual([
      "summary-stat-weekThisGoal",
      "summary-stat-weekStreak",
      "summary-stat-bodyWeight",
    ]);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
    expect(screen.queryByText("Ten rok")).toBeNull();
    expect(screen.queryByText("Dodaj dzisiejszą wagę")).toBeNull();
  });

  it("no weight yet: Dodaj / dzisiejszą wagę", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.getByText("Waga")).toBeOnTheScreen();
    expect(screen.getByText("Dodaj")).toBeOnTheScreen();
    expect(screen.getByText("dzisiejszą wagę")).toBeOnTheScreen();
  });

  it("weight logged today: the kg and dziś", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-18", 82.4);
    await renderThemed(<TrainingsScreen />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("dziś")).toBeOnTheScreen();
  });

  it("older weight: the last kg and its day", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-01", 83);
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<TrainingsScreen />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("ostatnio 17 gru")).toBeOnTheScreen();
  });

  it("tapping the tile opens the entry prefilled with the last weight; Zapisz logs today", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<TrainingsScreen />);
    await fireEvent.press(tile());
    expect(screen.getByTestId("body-weight-input").props.value).toBe("82,4");
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "82,1");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-17", kg: 82.4 }, { date: "2026-12-18", kg: 82.1 }]);
  });

  it("tracking off: no Waga tile, three picked stats, the picker has no Waga", async () => {
    kv.set("gymgate-weight-button", "0");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<TrainingsScreen />);
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeOnTheScreen();
    expect(screen.queryByTestId("summary-option-bodyWeight")).toBeNull();
  });

  it("never chosen: tracking follows the log; with a logged weight Waga is third and the picker picks two", async () => {
    kv.delete("gymgate-weight-button");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<TrainingsScreen />);
    expect(screen.getAllByTestId(/^summary-stat-/).at(-1)?.props.testID).toBe("summary-stat-bodyWeight");
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeOnTheScreen();
  });
});

describe("TrainingsScreen: starter plan runs on the user's own copy (#402, ADR 058)", () => {
  afterEach(() => {
    mockBuiltin.plans = [];
  });

  it("'Rozpocznij' copies the built-in plan under its name, starts the workout on the copy, and reuses it next time", async () => {
    const { ctx } = setupWorld();
    mockWorld.ctx = ctx;
    seedExercise(ctx.db, "e1", "Przysiad");
    const at = "2026-01-01T00:00:00.000Z";
    ctx.db.insert(plans).values({ id: "b1", name: "FBW Mężczyzna - Trening A", shortName: "FBW A", creatorUserId: null, isPublic: true, isFavorite: false, createdAt: at, updatedAt: at }).run();
    ctx.db.insert(planItems).values({ id: "pi1", planId: "b1", exerciseId: "e1", orderInPlan: 0 }).run();
    mockBuiltin.plans = listPlans(ctx.db, "builtin", "");
    await renderThemed(<TrainingsScreen />);
    await fireEvent.press(screen.getByTestId("starter-men"));
    await fireEvent.press(screen.getByTestId("starter-start"));
    const copy = listPlans(ctx.db, "mine", ctx.userId);
    expect(copy.map((p) => p.name)).toEqual(["FBW Mężczyzna - Trening A"]);
    expect(listWorkouts(ctx.db).map((w) => w.workoutPlanId)).toEqual([copy[0]!.id]);
    expect(mockPush).toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId("starter-start"));
    expect(listPlans(ctx.db, "mine", ctx.userId)).toHaveLength(1);
  });
});
