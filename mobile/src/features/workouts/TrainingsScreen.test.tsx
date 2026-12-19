import { fireEvent, screen } from "@testing-library/react-native";
import { getProfile, setBodyWeight } from "@/db/repositories";
import { setupWorld } from "@/db/testing";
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
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }), useIsFocused: () => true }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));
jest.mock("./queries", () => ({ useTrainings: () => ({ workouts: [], goals: null, builtinPlans: [] }) }));

const log = () => getProfile(mockWorld.ctx.db)?.bodyWeights;
const tile = () => screen.getByTestId("summary-stat-bodyWeight");
let kv: Map<string, string>;

/** The "Waga" tile of the summary card on Treningi (ADR 038). */
describe("TrainingsScreen: Waga tile", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12) });
    mockWorld.ctx = setupWorld().ctx;
    kv = new Map();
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

  it("switched off in the settings: the tile opens the stats picker, not the entry", async () => {
    kv.set("gymgate-weight-button", "0");
    await renderThemed(<TrainingsScreen />);
    await fireEvent.press(tile());
    expect(screen.getByText("Wybierz statystyki")).toBeOnTheScreen();
    expect(screen.queryByTestId("body-weight-input")).toBeNull();
  });
});
