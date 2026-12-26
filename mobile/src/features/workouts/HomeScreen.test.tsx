import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { deleteWorkout, getProfile, listPlans, listWorkouts, setActivePlan, setBodyWeight } from "@/db/repositories";
import { planItems, plans } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import type { CoachNotice } from "@/domain/coachNotice";
import { DEFAULT_PROGRESSION } from "@/domain/progression";
import { setCoachNews } from "@/features/coach/coachStore";
import { saveProgressionSettings, setProgressionStore } from "@/features/settings/progressionStore";
import { themes } from "@/theme";
import { renderThemed } from "@/ui/testUtils";
import fixture from "../../../../shared/parity/homeHints.json";
import { HomeScreen } from "./HomeScreen";

jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
const mockRouter = { push: jest.fn(), back: jest.fn(), navigate: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
  useDb: () => ({ userId: "u1" }),
}));
const mockData: { pulled: boolean; workouts: unknown[]; plans: unknown[]; builtin: unknown[] } = { pulled: true, workouts: [], plans: [], builtin: [] };
jest.mock("./queries", () => ({
  useTrainings: () => ({ workouts: mockData.workouts, goals: null, builtinPlans: mockData.builtin }),
  usePlansForNewWorkout: () => mockData.plans,
  useInitialPullDone: () => mockData.pulled,
}));

const log = () => getProfile(mockWorld.ctx.db)?.bodyWeights;
const tile = () => screen.getByTestId("summary-stat-bodyWeight");
let kv: Map<string, string>;

describe("HomeScreen: a new user (ADR 100)", () => {
  const press = (id: string) => fireEvent.press(screen.getByTestId(id));
  const at = "2026-01-01T00:00:00.000Z";
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-20T12:00:00.000Z") });
    const store = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => store.get(k) ?? null, setItemSync: (k, v) => void store.set(k, v) });
    mockData.workouts = [];
    mockData.plans = [];
    const { ctx } = setupWorld();
    mockWorld.ctx = ctx;
    seedExercise(ctx.db, "e1", "Przysiad");
    ["Trening A", "Trening B"].forEach((dayName, i) => {
      ctx.db.insert(plans).values({ id: `b${i}`, name: `FBW Mężczyzna - ${dayName}`, shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, programId: "fbw", programName: "FBW Mężczyzna", dayName, dayOrder: i, createdAt: at, updatedAt: at }).run();
      ctx.db.insert(planItems).values({ id: `pi${i}`, planId: `b${i}`, exerciseId: "e1", orderInPlan: 0 }).run();
    });
    mockData.builtin = listPlans(ctx.db, "builtin", "");
  });
  afterEach(() => {
    mockData.builtin = [];
    setProgressionStore(null);
    jest.useRealTimers();
  });

  it("the chosen plan becomes the user's own active plan with every day; no workout starts", async () => {
    const { ctx } = mockWorld;
    await renderThemed(<HomeScreen />);
    for (const id of ["start", "men", "new", "choose"]) await press(`plan-match-${id}`);
    const own = listPlans(ctx.db, "mine", ctx.userId);
    expect(own.map((p) => p.name).sort()).toEqual(["FBW Mężczyzna - Trening A", "FBW Mężczyzna - Trening B"]);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(own[0]!.programId);
    expect(listWorkouts(ctx.db)).toHaveLength(0);

    mockData.plans = own;
    await screen.unmount();
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("plan-match")).toBeNull();
    expect(screen.getByTestId("today-plan")).toBeOnTheScreen();
    expect(screen.getByTestId("first-step-start-current")).toBeOnTheScreen();
  });

  it("one step or the whole tutorial can be skipped, and stays skipped", async () => {
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("first-step-plan-current")).toBeOnTheScreen();
    await press("first-steps-skip");
    expect(screen.getByTestId("first-step-start-current")).toBeOnTheScreen();
    await press("first-steps-skip-all");
    expect(screen.queryByTestId("first-steps")).toBeNull();
    await screen.unmount();
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("first-steps")).toBeNull();
  });

  it("the tutorial waits for the first sync, so it does not flash to an old account", async () => {
    mockData.pulled = false;
    await renderThemed(<HomeScreen />);
    mockData.pulled = true;
    expect(screen.queryByTestId("first-steps")).toBeNull();
  });

  it("someone with a finished workout and no own plan gets the survey, not the tutorial", async () => {
    mockData.workouts = [{ ...fixture.hints.workouts.find((w) => w.status === "COMPLETED")!, workoutDate: "2020-01-01T10:00:00.000Z" }];
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("plan-match")).toBeOnTheScreen();
    expect(screen.queryByTestId("first-steps")).toBeNull();
  });
});

/** The "Waga" tile of the summary card on Start (ADR 038, 053, 054). */
describe("HomeScreen: Waga tile", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12) });
    mockWorld.ctx = setupWorld().ctx;
    kv = new Map([["gymgate-weight-button", "1"]]);
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
    mockData.workouts = [];
    mockData.plans = [];
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setProgressionStore(null));

  it("is the third tile; the separate button and the yearly tile are gone", async () => {
    await renderThemed(<HomeScreen />);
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
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("Waga")).toBeOnTheScreen();
    expect(screen.getByText("Dodaj")).toBeOnTheScreen();
    expect(screen.getByText("dzisiejszą wagę")).toBeOnTheScreen();
  });

  it("weight logged today: the kg and dziś", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-18", 82.4);
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("dziś")).toBeOnTheScreen();
  });

  it("older weight: the last kg and its day", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-01", 83);
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("82,4 kg")).toBeOnTheScreen();
    expect(screen.getByText("ostatnio 17 gru")).toBeOnTheScreen();
  });

  it("tapping the tile opens the entry prefilled with the last weight; Zapisz logs today", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    await fireEvent.press(tile());
    expect(screen.getByTestId("body-weight-input").props.value).toBe("82,4");
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "82,1");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-17", kg: 82.4 }, { date: "2026-12-18", kg: 82.1 }]);
  });

  it("the same weight as last time can be saved for today (the weight holds)", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    await fireEvent.press(tile());
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-17", kg: 82.4 }, { date: "2026-12-18", kg: 82.4 }]);
  });

  it("tracking off: no Waga tile by default, three picked stats, Waga is an optional pick (ADR 061)", async () => {
    kv.set("gymgate-weight-button", "0");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-option-bodyWeight")).toBeOnTheScreen();
  });

  it("never chosen: tracking follows the log; with a logged weight Waga is third and the picker picks two", async () => {
    kv.delete("gymgate-weight-button");
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    expect(screen.getAllByTestId(/^summary-stat-/).at(-1)?.props.testID).toBe("summary-stat-bodyWeight");
    await fireEvent.press(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeOnTheScreen();
  });

  it("no entry today: no extra button, the Waga tile is highlighted and opens the entry (ADR 061)", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-17", 82.4);
    await renderThemed(<HomeScreen />);
    expect(screen.getAllByLabelText(/Waga: .*Dodaj dzisiejszą wagę/)).toHaveLength(1);
    expect(tile().props.accessibilityHint).toBe("Brak wagi z dzisiaj");
    await fireEvent.press(tile());
    expect(screen.getByTestId("body-weight-input")).toBeOnTheScreen();
  });

  it("weight logged today: the tile is not highlighted", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-18", 82.4);
    await renderThemed(<HomeScreen />);
    expect(tile().props.accessibilityHint).toBeUndefined();
  });
});

const plan = (id: string, name: string, isFavorite: boolean) => ({ id, name, creatorUserId: "u1", isFavorite, items: [{ id: "i", exerciseId: "bench", orderInPlan: 1, exercise: { name: "Wyciskanie leżąc", muscleGroups: [] } }] });
/** The same plan with a squat too, the exercise with the best recent progress in the fixture. */
const withSquat = <P extends { items: unknown[] }>(p: P): P => ({ ...p, items: [...p.items, { id: "i2", exerciseId: "squat", orderInPlan: 2, exercise: { name: "Przysiad", muscleGroups: [] } }] });
const done = () => fixture.hints.workouts.filter((w) => w.status !== "DRAFT");

// Before the suites that unmount and render again in one test: that breaks the tests after them.
describe("HomeScreen: the active plan (ADR 067)", () => {
  const day = (id: string, dayName: string, dayOrder: number) => ({ ...plan(id, `Split - ${dayName}`, false), programId: "split", programName: "Split", dayName, dayOrder });
  const doneOn = (workoutPlanId: string, workoutDate: string) => ({ id: `w-${workoutPlanId}-${workoutDate}`, workoutPlanId, workoutDate, status: "COMPLETED", items: [] });
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-20T12:00:00.000Z") });
    mockWorld.ctx = setupWorld().ctx;
    setProgressionStore({ getItemSync: () => null, setItemSync: () => undefined });
    mockData.plans = [day("d2", "Dół", 1), day("d1", "Góra", 0), day("d3", "Ręce", 2), plan("fav", "Ulubiony", true)];
    // Góra, then Dół last: Ręce is next.
    mockData.workouts = [doneOn("d1", "2026-12-15T10:00:00.000Z"), doneOn("d2", "2026-12-18T10:00:00.000Z")];
  });
  afterEach(() => {
    setProgressionStore(null);
    jest.useRealTimers();
  });

  it("today's day of the plan has the one big button above the achievements, the other days follow; a day starts its workout (ADR 076)", async () => {
    setActivePlan(mockWorld.ctx, "split");
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("today-plan")).toHaveTextContent(/^Dziś.*Ręce.*Split · 1 ćwiczenie.*Rozpocznij trening$/);
    expect(screen.getByTestId("quick-plan-d3")).toHaveTextContent("Rozpocznij trening");
    expect(screen.getByTestId("other-days")).toHaveTextContent(/^Inny dzień planu.*Góra.*Dół/);
    expect(screen.root).toHaveTextContent(/Rozpocznij trening.*Twoje osiągnięcia/);
    expect(screen.queryByTestId("quick-start")).toBeNull();
    expect(screen.queryByTestId("home-active-hint")).toBeNull();
    const at = "2026-12-01T10:00:00.000Z";
    mockWorld.ctx.db.insert(plans).values({ id: "d3", name: "Split - Ręce", creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: at, updatedAt: at }).run();
    await fireEvent.press(screen.getByTestId("quick-plan-d3"));
    expect(listWorkouts(mockWorld.ctx.db).map((w) => w.workoutPlanId)).toEqual(["d3"]);
  });

  it("the hints are about the recommended day only, not a favourite plan, and name it (ADR 071)", async () => {
    mockData.plans = [day("d1", "Góra", 0), withSquat(day("d2", "Nogi", 1)), plan("fav", "Ulubiony", true)];
    mockData.workouts = [...done(), doneOn("d1", "2026-12-18T10:00:00.000Z")];
    setActivePlan(mockWorld.ctx, "split");
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("home-hints")).toHaveTextContent(/^Podpowiedzi · Nogi.*Ostatnio dobrze Ci idzie: Przysiad/);
  });

  it("after a finished workout today, also one without a plan, nothing is offered: only what comes next (#526, ADR 098)", async () => {
    mockData.workouts = [...mockData.workouts, { ...doneOn("x", "2026-12-20T08:00:00.000Z"), workoutPlanId: null }];
    setActivePlan(mockWorld.ctx, "split");
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("done-today")).toHaveTextContent(/^Dziś.*Trening zrobiony.*Następnym razem: Ręce$/);
    expect(screen.queryByTestId("home-active-plan")).toBeNull();
    expect(screen.queryByText("Rozpocznij trening")).toBeNull();
  });

  it("after a finished workout today without an active plan the quick start waits too (#526)", async () => {
    mockData.workouts = [doneOn("fav", "2026-12-20T08:00:00.000Z")];
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("done-today")).toHaveTextContent(/Trening zrobiony$/);
    expect(screen.queryByTestId("quick-start")).toBeNull();
  });

  it("an extra day (ADR 070) comes last with 'Dodatkowy' and is never today's day", async () => {
    // Ręce is extra and first in day order: Góra, Dół, then Ręce; after Dół the rotation wraps to Góra.
    mockData.plans = [{ ...day("d3", "Ręce", 0), dayOptional: true }, day("d1", "Góra", 1), day("d2", "Dół", 2)];
    setActivePlan(mockWorld.ctx, "split");
    await renderThemed(<HomeScreen />);
    expect(screen.getByTestId("today-plan")).toHaveTextContent(/Góra/);
    expect(screen.getByTestId("other-days")).toHaveTextContent(/Dół.*Ręce.*Dodatkowy/);
    expect(screen.getByTestId("quick-plan-d3")).toContainElement(screen.getByTestId("home-extra-d3"));
    expect(screen.queryByTestId("home-extra-d2")).toBeNull();
  });

  it("no active plan (or it is gone): the hint above the favourites' quick start", async () => {
    setActivePlan(mockWorld.ctx, "deleted-plan");
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("home-active-plan")).toBeNull();
    expect(screen.getByTestId("home-active-hint")).toHaveTextContent(/Ustaw plan jako aktywny, a tu zobaczysz jego dni\./);
    await fireEvent.press(screen.getByTestId("home-open-plans"));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/plans");
    expect(screen.getByTestId("quick-start")).toBeOnTheScreen();
    expect(screen.getByTestId("quick-plan-fav")).toBeOnTheScreen();
  });
});

describe("HomeScreen: quick start and hints (#404)", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-20T12:00:00.000Z") });
    mockWorld.ctx = setupWorld().ctx;
    kv = new Map();
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
    mockData.workouts = done();
    mockData.plans = [plan("a", "Plan A", true), plan("b", "Plan B", false), plan("c", "Plan C", true)];
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => setProgressionStore(null));

  it("Twoje osiągnięcia: a drop in the last workout shows a gentle note; none without a drop (ADR 062)", async () => {
    mockData.workouts = fixture.dip[0].workouts as never;
    const first = await renderThemed(<HomeScreen />);
    expect(await screen.findByText("Twoje osiągnięcia")).toBeOnTheScreen();
    expect(screen.getByText("Ostatnio słabiej: Wyciskanie leżąc")).toBeOnTheScreen();
    expect(screen.getByText(/^75 kg, wcześniej 80 kg\..*wrócić do 80 kg\.$/)).toBeOnTheScreen();
    const color = (text: string | RegExp) => StyleSheet.flatten(screen.getByText(text).props.style).color;
    expect(color("Ostatnio słabiej: Wyciskanie leżąc")).toBe(themes.dark.colors.text); // not an error of the app (ADR 088)
    expect(screen.getByTestId("dip-note")).toHaveStyle({ backgroundColor: themes.dark.colors.surface2 }); // stands out from the cards (#511, ADR 096)
    await first.unmount();
    mockData.workouts = fixture.dip[2].workouts as never;
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("dip-note")).toBeNull();
  });

  it("favourite plans start with one tap; no Pusty trening or Wszystkie plany there", async () => {
    const at = "2026-12-01T10:00:00.000Z";
    mockWorld.ctx.db.insert(plans).values({ id: "c", name: "Plan C", creatorUserId: "u1", isPublic: false, isFavorite: true, createdAt: at, updatedAt: at }).run();
    await renderThemed(<HomeScreen />);
    expect(screen.queryByText("Plan B")).toBeNull();
    await fireEvent.press(screen.getByTestId("quick-plan-c"));
    expect(mockRouter.navigate).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/workout/[id]" }));
    expect(screen.queryByText("Pusty trening")).toBeNull();
    expect(screen.queryByText("Wszystkie plany")).toBeNull();
  });

  it("no favourite plans: no quick start section", async () => {
    mockData.plans = (mockData.plans as Array<Record<string, unknown>>).map((p) => ({ ...p, isFavorite: false }));
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("quick-start")).toBeNull();
  });

  it("a workout in progress replaces the quick start", async () => {
    mockData.workouts = [...done(), { ...fixture.hints.workouts[3], workoutName: "Nogi" }];
    await renderThemed(<HomeScreen />);
    expect(screen.queryByTestId("quick-start")).toBeNull();
    expect(screen.getByText("Nogi")).toBeOnTheScreen();
  });

  it("hints: progress only with suggestions off, the plan target first with them on", async () => {
    mockData.plans = mockData.plans.map(withSquat as never);
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("Ostatnio dobrze Ci idzie: Przysiad")).toBeOnTheScreen();
    expect(screen.queryByText("Dziś spróbuj 65 kg")).toBeNull();
    saveProgressionSettings({ ...DEFAULT_PROGRESSION, enabled: true });
    await screen.unmount();
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("Dziś spróbuj 65 kg")).toBeOnTheScreen();
    expect(screen.getByText("Wyciskanie leżąc · 3 × 6 powt.")).toBeOnTheScreen();
  });

  it("no data: no hints", async () => {
    mockData.workouts = [];
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("Start")).toBeOnTheScreen();
    expect(screen.queryByTestId("home-hints")).toBeNull();
  });

  it("the coach's change is a card on Start until it is accepted (ADR 079)", async () => {
    const accept = jest.fn(() => setCoachNews([]));
    setCoachNews([{ id: "n1", coachName: "Mateusz Kowal" } as CoachNotice], accept);
    await renderThemed(<HomeScreen />);
    expect(screen.getByText("Trener zmienił Twój plan")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("coach-accept-change"));
    expect(accept).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("coach-change")).toBeNull();
  });
});
