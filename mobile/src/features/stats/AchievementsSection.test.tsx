import { fireEvent, screen } from "@testing-library/react-native";
import { getProfile, setBodyWeight } from "@/db/repositories";
import { setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { AchievementsSection } from "./AchievementsSection";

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
  useDb: () => ({ userId: "u1" }),
}));

const log = () => getProfile(mockWorld.ctx.db)?.bodyWeights;
const tile = () => screen.getByTestId("summary-stat-bodyWeight");
let kv: Map<string, string>;

/** The "Waga" tile of the summary card in Statystyki (ADR 038, 053, 054, 112). */
describe("AchievementsSection: Waga tile", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12) });
    mockWorld.ctx = setupWorld().ctx;
    kv = new Map([["gymgate-weight-button", "1"]]);
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setProgressionStore(null));

  it("is the third tile; the separate button and the yearly tile are gone", async () => {
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getAllByTestId(/^summary-stat-/).map((el) => el.props.testID)).toEqual([
      "summary-stat-weekThisGoal",
      "summary-stat-recordsThisMonth",
      "summary-stat-bodyWeight",
    ]);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
    expect(screen.queryByText("Ten rok")).toBeNull();
    expect(screen.queryByText("Dodaj dzisiejszą wagę")).toBeNull();
  });

  it("no weight yet: Dodaj / dzisiejszą wagę", async () => {
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getByText("Waga")).toBeOnTheScreen();
    expect(screen.getByText("Dodaj")).toBeOnTheScreen();
    expect(screen.getByText("dzisiejszą wagę")).toBeOnTheScreen();
  });

  it("weight logged today: the kg and dziś", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-18", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("dziś")).toBeOnTheScreen();
  });

  it("older weight: the last kg and its day", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-01", 83);
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("ostatnio 17 gru")).toBeOnTheScreen();
  });

  it("tapping the tile opens the entry prefilled with the last weight; Zapisz logs today", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    await fireEvent.press(tile());
    expect(screen.getByTestId("body-weight-input").props.value).toBe("82,4");
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "82,1");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-17", kg: 82.4 }, { date: "2026-12-18", kg: 82.1 }]);
  });

  it("the same weight as last time can be saved for today (the weight holds)", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    await fireEvent.press(tile());
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-17", kg: 82.4 }, { date: "2026-12-18", kg: 82.4 }]);
  });

  it("tracking off: no Waga tile by default, three picked stats, Waga is an optional pick (ADR 061)", async () => {
    kv.set("gymgate-weight-button", "0");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-option-bodyWeight")).toBeOnTheScreen();
  });

  it("never chosen: tracking follows the log; with a logged weight Waga is third and the picker picks two", async () => {
    kv.delete("gymgate-weight-button");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getAllByTestId(/^summary-stat-/).at(-1)?.props.testID).toBe("summary-stat-bodyWeight");
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeOnTheScreen();
  });

  it("no entry today: no extra button, the Waga tile is highlighted and opens the entry (ADR 061)", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(screen.getAllByLabelText(/Waga: .*Dodaj dzisiejszą wagę/)).toHaveLength(1);
    expect(tile().props.accessibilityHint).toBe("Brak wagi z dzisiaj");
    await fireEvent.press(tile());
    expect(screen.getByTestId("body-weight-input")).toBeOnTheScreen();
  });

  it("weight logged today: the tile is not highlighted", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-18", 82.4);
    await renderThemed(<AchievementsSection workouts={[]} goals={null} />);
    expect(tile().props.accessibilityHint).toBeUndefined();
  });
});
