import { setProgressionStore } from "@/features/settings/progressionStore";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { addItem, addSet, completeWorkout, createGym, createMachine, createWorkout, setBodyWeight, setExerciseTimed, setWeeklyGoals } from "@/db/repositories";
import { eq } from "drizzle-orm";
import { exercises } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { changeGoal } from "@/domain/weeklyStreak";
import { themes } from "@/theme";
import { renderThemed } from "@/ui/testUtils";
import { GymWeightsScreen } from "./GymWeightsScreen";
import { StatsExerciseScreen } from "./StatsExerciseScreen";
import { StatsScreen } from "./StatsScreen";

const mockRouter = { back: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
}));

// The pan hook is replaced by one that hands its config to the test, which then plays the gesture.
const mockPan: {
  config: {
    onActivate: (e: { x: number }) => void;
    onUpdate: (e: { x: number }) => void;
    onFinalize: () => void;
  };
} = {
  config: null as never,
};
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: (config: never) => {
    mockPan.config = config;
    return {};
  },
}));

// react-native-svg renders <Text> children as a TSpan host element whose `content` prop holds the string.
const readout = () =>
  (
    screen.getByTestId("chart-scrub-readout").children[0] as unknown as {
      props: { content: string };
    }
  ).props.content;

const BENCH = "aaaaaaaa-0000-4000-8000-000000000001";
const SQUAT = "aaaaaaaa-0000-4000-8000-000000000002";

function world() {
  const w = setupWorld();
  mockWorld.ctx = w.ctx;
  mockRouter.push.mockClear();
  return w;
}
function day(ctx: Ctx, date: string, ex: string, sets: Array<[number, number]>) {
  const w = createWorkout(ctx, { workoutDate: `${date}T12:00:00.000Z` });
  const item = addItem(ctx, w.id, ex);
  sets.forEach(([weight, repetitions]) => addSet(ctx, item.id, { weight, repetitions }));
  completeWorkout(ctx, w.id, 100);
}

describe("StatsScreen muscle map (#239)", () => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  it("shows the parts of the last 7 days, then of 30 days", async () => {
    const { ctx } = world();
    seedExercise(ctx.db, BENCH, "Wyciskanie");
    day(ctx, ago(1), BENCH, [[60, 8], [60, 8]]);
    day(ctx, ago(20), BENCH, [[60, 8]]);
    await renderThemed(<StatsScreen />);
    expect(screen.queryByTestId("muscle-map")).toBeNull();
    await fireEvent.press(screen.getByTestId("muscle-map-toggle"));
    expect(screen.getByText("Klatka piersiowa 2")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("stats-muscles-30"));
    expect(screen.getByText("Klatka piersiowa 3")).toBeOnTheScreen();
  });

  it("says when the last 7 days are empty, and is hidden after 30", async () => {
    const { ctx } = world();
    seedExercise(ctx.db, BENCH, "Wyciskanie");
    day(ctx, ago(40), BENCH, [[60, 8]]);
    const { unmount } = await renderThemed(<StatsScreen />);
    expect(screen.queryByTestId("muscle-map-toggle")).toBeNull();
    await unmount();
    day(ctx, ago(20), BENCH, [[60, 8]]);
    await renderThemed(<StatsScreen />);
    await fireEvent.press(screen.getByTestId("muscle-map-toggle"));
    expect(screen.getByText("W ostatnich 7 dniach bez treningu.")).toBeOnTheScreen();
  });
});

describe("StatsScreen streak tile", () => {
  afterEach(() => jest.useRealTimers());
  // Wednesday 2026-05-13 12:00 UTC.
  const freeze = () => jest.useFakeTimers({ now: new Date("2026-05-13T12:00:00.000Z"), doNotFake: ["nextTick", "setImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });

  it("opens the weeks with the workouts done in each (#257)", async () => {
    const { ctx } = world();
    seedExercise(ctx.db, BENCH, "Wyciskanie");
    day(ctx, new Date().toISOString().slice(0, 10), BENCH, [[60, 8]]);
    await renderThemed(<StatsScreen />);
    await fireEvent.press(screen.getByTestId("stat-card-Seria"));
    expect(screen.getByText("Tydzień po tygodniu")).toBeOnTheScreen();
    expect(screen.getByText("1 z 1")).toBeOnTheScreen();
  });

  it("shows the streak from the local database, plural and done hint", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-05-12", BENCH, [[50, 5]]);
    day(ctx, "2026-05-06", BENCH, [[50, 5]]);
    day(ctx, "2026-04-29", BENCH, [[50, 5]]);
    freeze();
    await renderThemed(<StatsScreen />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("3")).toBeOnTheScreen();
    expect(within(tile).getByText("tygodnie z rzędu")).toBeOnTheScreen();
    expect(within(tile).getByText("Ten tydzień zaliczony")).toBeOnTheScreen();
  });

  it("asks to keep the streak when only last week counts, and ignores drafts", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-05-06", BENCH, [[50, 5]]);
    createWorkout(ctx, { workoutDate: "2026-05-12T12:00:00.000Z" }); // draft
    freeze();
    await renderThemed(<StatsScreen />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("1")).toBeOnTheScreen();
    expect(within(tile).getByText("tydzień z rzędu")).toBeOnTheScreen();
    expect(within(tile).getByText("Zrób trening w tym tygodniu, żeby utrzymać serię")).toBeOnTheScreen();
  });

  it("uses the weekly goal from the device: a week counts only with enough workouts (#222)", async () => {
    const data = new Map([["gymgate-weekly-goal", "2"]]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      const { db, ctx } = world();
      seedExercise(db, BENCH, "Wyciskanie");
      day(ctx, "2026-05-12", BENCH, [[50, 5]]);
      day(ctx, "2026-05-05", BENCH, [[50, 5]]);
      day(ctx, "2026-05-07", BENCH, [[50, 5]]);
      day(ctx, "2026-04-28", BENCH, [[50, 5]]);
      freeze();
      await renderThemed(<StatsScreen />);
      const tile = screen.getByTestId("stat-card-Seria");
      expect(within(tile).getByText("1")).toBeOnTheScreen();
      expect(within(tile).getByText("Utrzymaj serię: 1 z 2 w tym tygodniu")).toBeOnTheScreen();
    } finally {
      setProgressionStore(null);
    }
  });

  it("judges each week by the goal it had (ADR 021)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    for (const d of ["2026-05-12", "2026-05-05", "2026-04-28"]) day(ctx, d, BENCH, [[50, 5]]);
    freeze();
    setWeeklyGoals(ctx, changeGoal([{ week: 0, goal: 1 }], 2, new Date()));
    await renderThemed(<StatsScreen />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("2")).toBeOnTheScreen();
    expect(within(tile).getByText("Utrzymaj serię: 1 z 2 w tym tygodniu")).toBeOnTheScreen();
    await fireEvent.press(tile);
    expect(screen.getByText("Cel osiągnięty: 2 z 3 tyg.")).toBeOnTheScreen();
    expect(screen.getByText("Od tego tygodnia cel: 2 treningi")).toBeOnTheScreen();
  });

  it("shows 0 and the starting hint with no workouts", async () => {
    world();
    await renderThemed(<StatsScreen />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("0")).toBeOnTheScreen();
    expect(within(tile).getByText("tygodni z rzędu")).toBeOnTheScreen();
    expect(within(tile).getByText("Zrób trening, żeby zacząć serię")).toBeOnTheScreen();
  });
});

describe("StatsScreen", () => {
  it("has a quiet 'Ciężary na siłowniach' row at the bottom that opens the gym weights screen (#401)", async () => {
    world();
    await renderThemed(<StatsScreen />);
    const entry = screen.getByTestId("open-gym-weights");
    expect(entry).toHaveTextContent("Ciężary na siłowniachOstatnie ciężary na każdej siłowni i maszynie");
    await fireEvent.press(entry);
    expect(mockRouter.push).toHaveBeenCalledWith("/gym-weights");
  });
  it("before the first workout: the week to fill, no zeros, the gym row stays (ADR 141)", async () => {
    world();
    await renderThemed(<StatsScreen />);
    expect(screen.getByRole("header", { name: "Statystyki" })).toBeOnTheScreen();
    expect(screen.getByTestId("first-week-start")).toBeOnTheScreen();
    expect(screen.queryByText("Twoje rekordy")).toBeNull();
    expect(screen.queryByText("wykonanych serii")).toBeNull();
    expect(screen.getByTestId("open-gym-weights")).toBeOnTheScreen();
  });
  it("shows repetitions instead of 0 kg for an exercise without load; the tiles say what they count", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Podciąganie");
    day(ctx, "2026-03-01", BENCH, [[0, 8], [0, 11]]);
    day(ctx, "2026-03-08", BENCH, [[0, 7]]);
    await renderThemed(<StatsScreen />);
    expect(screen.getByTestId(`stat-row-${BENCH}`)).toHaveTextContent(/11 powt\./);
    await fireEvent.press(screen.getByTestId("stats-mode-current"));
    expect(screen.getByTestId(`stat-row-${BENCH}`)).toHaveTextContent(/7 powt\./);
    expect(screen.getByTestId("stat-card-Ostatni miesiąc")).toBeOnTheScreen();
    expect(screen.getByTestId("stat-card-Ostatni rok")).toBeOnTheScreen();
  });
  it("lists records descending with comma decimals and switches to current weights", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    seedExercise(db, SQUAT, "Przysiad");
    day(ctx, "2026-03-01", BENCH, [
      [92.5, 5],
      [60, 8],
    ]);
    day(ctx, "2026-03-08", BENCH, [[50, 8]]);
    day(ctx, "2026-03-09", SQUAT, [[100, 5]]);
    await renderThemed(<StatsScreen />);
    expect(screen.getByText("100 kg")).toBeOnTheScreen();
    expect(screen.getByText("92,5 kg")).toBeOnTheScreen();
    const rows = screen.getAllByTestId(/^stat-row-/);
    expect(rows[0]).toHaveProp("testID", `stat-row-${SQUAT}`);
    await fireEvent.press(screen.getByTestId("stats-mode-current"));
    expect(screen.getByText("Obecne ciężary")).toBeOnTheScreen();
    expect(screen.getByText("50 kg")).toBeOnTheScreen(); // first set of the newest bench workout
    expect(screen.queryByText("92,5 kg")).toBeNull();
    await fireEvent.press(screen.getByTestId(`stat-row-${BENCH}`));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/stats-exercise",
      params: { id: BENCH },
    });
  });
});

describe("StatsExerciseScreen", () => {
  it("shows the tiles, chart and sessions, and re-orders the last 8", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-08-14", BENCH, [
      [60, 8],
      [65, 6],
      [70, 5],
    ]);
    day(ctx, "2026-09-07", BENCH, [
      [62.5, 8],
      [67.5, 6],
      [72.5, 5],
    ]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByText("Wyciskanie")).toBeOnTheScreen();
    expect(screen.getAllByText("72,5 kg").length).toBeGreaterThan(0); // tile (+ chart value)
    expect(screen.getByText("Powt. w rekordzie")).toBeOnTheScreen();
    // "Ostatnio" tile + the last and the best set in "Na siłowniach" (#351)
    expect(screen.getAllByText("72,5 kg × 5")).toHaveLength(3);
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("72,5 kg");
    const sessions = () => screen.getAllByTestId("stats-session");
    expect(sessions()).toHaveLength(2);
    // Month timeline (ADR 064): month headers, the day, the sets.
    expect(screen.getAllByTestId("session-month")).toHaveLength(2);
    expect(screen.getByText("Wrzesień 2026")).toBeOnTheScreen();
    expect(sessions()[0]).toHaveTextContent(/7 wrz/);
    expect(sessions()[0]).toHaveTextContent(/62,5 kg × 8, 67,5 kg × 6, 72,5 kg × 5/);
    await fireEvent.press(screen.getByTestId("stats-order-asc"));
    expect(sessions()[0]).toHaveTextContent(/14 sie/);
    await fireEvent.press(screen.getByTestId("stats-back"));
    expect(mockRouter.back).toHaveBeenCalled();
  });
  it("an exercise measured in time shows its longest time and a chart of times (ADR 128)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Plank");
    setExerciseTimed(ctx, BENCH, true);
    for (const seconds of [75, 60]) {
      const w = createWorkout(ctx);
      const item = addItem(ctx, w.id, BENCH);
      addSet(ctx, item.id, { weight: 0, repetitions: 0, durationSeconds: seconds });
      completeWorkout(ctx, w.id, 60);
    }
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByText("Najdłuższy czas")).toBeOnTheScreen();
    expect(screen.getAllByText("1:15").length).toBeGreaterThan(0); // tile (+ chart axis)
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("1:00");
    expect(screen.queryByTestId("stats-metric-e1rm")).toBeNull();
    await renderThemed(<StatsScreen />);
    expect(screen.getByTestId(`stat-row-${BENCH}`)).toHaveTextContent(/1:15/);
  });
  it("shows the exercise's rep range and saves an own one (#137)", async () => {
    const { db } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
      expect(screen.getByTestId("exercise-time")).toHaveTextContent("ok. 6 min · 3 serie", { exact: true });
      // "Twoje ustawienia treningowe · Zmień" over three tiles in one button (#304); no caption while the values are the defaults.
      expect(screen.getByTestId("exercise-tile-sets")).toHaveTextContent("Serie3", { exact: true });
      expect(screen.getByTestId("exercise-tile-reps")).toHaveTextContent("Powtórzenia8-12", { exact: true });
      expect(screen.getByTestId("exercise-tile-kind")).toHaveTextContent("RodzajIzolowane", { exact: true });
      expect(screen.getByTestId("exercise-rep-range").props.accessibilityLabel).toBe("Serie i powtórzenia: 3 × 8-12, zmień");
      expect(screen.getByTestId("exercise-rep-range-edit")).toHaveTextContent("Zmień", { exact: true });
      expect(screen.getByText("Twoje ustawienia treningowe")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("exercise-rep-range"));
      await fireEvent.changeText(screen.getByTestId("rep-range-min"), "10");
      await fireEvent.changeText(screen.getByTestId("rep-range-max"), "15");
      await fireEvent.press(screen.getByTestId("rep-range-sets-4"));
      await fireEvent.press(screen.getByTestId("rep-range-save"));
      expect(screen.getByTestId("exercise-tile-sets")).toHaveTextContent("Serie4Własne", { exact: true });
      expect(screen.getByTestId("exercise-time")).toHaveTextContent("ok. 8 min · 4 serie", { exact: true });
      expect(screen.getByTestId("exercise-tile-reps")).toHaveTextContent("Powtórzenia10-15Własne", { exact: true });
      expect(screen.getByTestId("exercise-tile-kind")).toHaveTextContent("RodzajIzolowane", { exact: true });
      const stored = JSON.parse(data.get("progression") ?? "{}");
      expect(stored.ranges).toEqual({ [BENCH]: { repMin: 10, repMax: 15 } });
      expect(stored.sets).toEqual({ [BENCH]: 4 });
      // "Domyślny" resets both; "Zmień" opens the same window.
      await fireEvent.press(screen.getByTestId("exercise-rep-range-edit"));
      expect(screen.getByText("Serie i powtórzenia")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("rep-range-default"));
      expect(screen.getByTestId("exercise-tile-sets")).toHaveTextContent("Serie3", { exact: true });
      expect(screen.getByTestId("exercise-tile-reps")).toHaveTextContent("Powtórzenia8-12", { exact: true });
    } finally {
      setProgressionStore(null);
    }
  });
  it("paints the hero tiles with the theme's tile tokens and draws its band (ADR 032)", async () => {
    const { db } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />, "talerze-dark");
    const t = themes["talerze-dark"];
    (["sets", "reps", "kind"] as const).forEach((id, i) => {
      expect(screen.getByTestId(`exercise-tile-${id}`)).toHaveStyle({ backgroundColor: t.tiles[i].bg, borderRadius: t.radii.tile });
      expect(screen.getByText(id === "sets" ? "Serie" : id === "reps" ? "Powtórzenia" : "Rodzaj")).toHaveStyle({ color: t.tiles[i].label });
    });
    expect(screen.getByText("3")).toHaveStyle({ color: t.tiles[0].fg });
    // Talerze tiles are round plates with an inner rim.
    expect(screen.getByTestId("exercise-tile-sets")).toHaveStyle({ aspectRatio: 1, borderWidth: 0 });
    expect(t.tileShape.disc).toBe(true);
    expect(themes.dark.tileShape).toEqual({ disc: false, ring: [] });
    expect(screen.queryByTestId("card-band")).toBeNull(); // Talerze has no band
  });
  it("draws the band over the hero card in a banded theme", async () => {
    const { db } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />, "granat-dark");
    expect(screen.getByTestId("card-band")).toBeOnTheScreen();
  });
  it("shows the best estimated 1RM tile and switches the chart metric (draft ignored)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-03-01", BENCH, [
      [100, 5],
      [80, 10],
    ]);
    day(ctx, "2026-03-08", BENCH, [[60, 12]]);
    const draft = createWorkout(ctx, { workoutDate: "2026-03-09T12:00:00.000Z" });
    addSet(ctx, addItem(ctx, draft.id, BENCH).id, { weight: 200, repetitions: 10 });
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByText("Szac. 1RM")).toBeOnTheScreen();
    expect(screen.getByText("116,7 kg")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("60 kg");
    await fireEvent.press(screen.getByTestId("stats-metric-e1rm"));
    expect(screen.getByText("Szac. 1RM w czasie")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("84 kg");
    expect(screen.queryByTestId("stats-metric-volume")).toBeNull();
  });
  it("shows the trend tiles: 1RM change, sessions since the record, frequency and last session", async () => {
    jest.useFakeTimers({
      doNotFake: ["nextTick", "setImmediate", "setTimeout", "setInterval", "queueMicrotask"],
    });
    jest.setSystemTime(new Date("2026-03-15T12:00:00.000Z"));
    try {
      const { db, ctx } = world();
      seedExercise(db, BENCH, "Wyciskanie");
      day(ctx, "2026-03-01", BENCH, [
        [100, 5],
        [80, 10],
      ]);
      day(ctx, "2026-03-08", BENCH, [[60, 12]]);
      await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
      expect(screen.getByTestId("insight-change4w")).toHaveTextContent("1RM · 4 tyg.brak");
      expect(screen.getByTestId("insight-change12w")).toHaveTextContent("1RM · 12 tyg.brak");
      expect(screen.getByTestId("insight-since-record")).toHaveTextContent("Od rekordu1 trening");
      expect(screen.getByTestId("insight-per-week")).toHaveTextContent("Częstość0,5× / tydz.");
      expect(screen.getByTestId("insight-last")).toHaveTextContent("Ostatni raz7 dni temu");
    } finally {
      jest.useRealTimers();
    }
  });
  it("shows 12 sessions, Pokaż więcej adds the rest (ADR 064)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    for (let d = 1; d <= 14; d++)
      day(ctx, `2026-03-${String(d).padStart(2, "0")}`, BENCH, [[50 + d, 5]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getAllByTestId("stats-session")).toHaveLength(12);
    await fireEvent.press(screen.getByTestId("sessions-more"));
    expect(screen.getAllByTestId("stats-session")).toHaveLength(14);
    expect(screen.queryByTestId("sessions-more")).toBeNull();
  });
  it("empty history: one line instead of tiles and chart, fallback title", async () => {
    world();
    await renderThemed(<StatsExerciseScreen exerciseId="missing" />);
    expect(screen.getByText("Szczegóły ćwiczenia")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-no-history")).toHaveTextContent("Dodaj to ćwiczenie do treningu, a zobaczysz tu rekord i wykres.");
    expect(screen.queryByText("Maks. ciężar")).toBeNull();
    expect(screen.queryByTestId("exercise-open-edit")).toBeNull();
  });
  it("shows main and secondary groups; 'Edytuj' for the author", async () => {
    const { db, ctx } = world();
    seedExercise(db, "own", "Martwy ciąg", ctx.userId);
    db.update(exercises).set({ muscleGroups: ["BACK", "GLUTES"], primaryMuscleGroups: ["BACK"], description: "Plecy proste" }).where(eq(exercises.id, "own")).run();
    await renderThemed(<StatsExerciseScreen exerciseId="own" />);
    // Legacy groups: BACK reads as its detailed muscles.
    expect(screen.getByTestId("exercise-main-groups")).toHaveTextContent("Główne · PlecyNajszerszy grzbietuRównoległoboczne (środek pleców)");
    expect(screen.getByTestId("exercise-secondary-groups")).toHaveTextContent("Pomocnicze · PośladkiPośladek wielki");
    // Description sits under the equipment badge in the name column (#304).
    expect(screen.getByTestId("exercise-description")).toHaveTextContent("Plecy proste");
    await fireEvent.press(screen.getByTestId("exercise-open-edit"));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/exercise-edit", params: { id: "own" } });
  });
  it("hero card: detailed main and secondary muscles shown directly, no 'Szczegóły' toggle; equipment badge (#304)", async () => {
    const { db } = world();
    seedExercise(db, "ohp", "Wyciskanie nad głowę");
    db.update(exercises)
      .set({ muscleGroups: ["SHOULDERS", "CHEST", "TRICEPS"], muscles: ["FRONT_DELTS", "SIDE_DELTS", "UPPER_CHEST", "TRICEPS"], primaryMuscles: ["FRONT_DELTS"], equipment: "FREE_WEIGHT" })
      .where(eq(exercises.id, "ohp"))
      .run();
    await renderThemed(<StatsExerciseScreen exerciseId="ohp" />);
    expect(screen.getByRole("header", { name: "Wyciskanie nad głowę" })).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-equipment")).toHaveTextContent("Wolny ciężar");
    expect(screen.getByTestId("exercise-photo-placeholder")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-main-groups")).toHaveTextContent("Główne · BarkiPrzód barków");
    expect(screen.getByTestId("exercise-secondary-groups")).toHaveTextContent("Pomocnicze · Barki, Klatka, TricepsBok barkówGórna klatkaTrójgłowy, głowa długaTrójgłowy, głowa bocznaTrójgłowy, głowa przyśrodkowa");
    expect(screen.queryByTestId("exercise-muscles-toggle")).toBeNull();
    expect(screen.queryByText("Szczegóły")).toBeNull();
  });
  it("sections: 'Osiągnięcia' by default, a tab tap or a swipe switches the page (#304)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-03-01", BENCH, [[60, 5]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    const selected = () =>
      ["records", "trend", "history", "versions"].filter((k) => screen.getByTestId(`exercise-tab-${k}`).props.accessibilityState.selected);
    expect(selected()).toEqual(["records"]);
    expect(within(screen.getByTestId("exercise-page-records")).getByText("Maks. ciężar")).toBeOnTheScreen();
    expect(within(screen.getByTestId("exercise-page-trend")).getByTestId("insight-change4w")).toBeOnTheScreen();
    expect(within(screen.getByTestId("exercise-page-history")).getAllByTestId("stats-session")).toHaveLength(1);
    await fireEvent.press(screen.getByTestId("exercise-tab-history"));
    expect(selected()).toEqual(["history"]);
    const width = screen.getByTestId("exercise-page-records").props.style.width as number;
    await fireEvent(screen.getByTestId("exercise-pager"), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: width, y: 0 } } });
    expect(selected()).toEqual(["trend"]);
  });
  it("'Wersje': alternatives on the same main muscles open that exercise (#304)", async () => {
    const { db } = world();
    seedExercise(db, "squat", "Przysiad");
    seedExercise(db, "lunge", "Wykroki");
    seedExercise(db, "bench", "Wyciskanie");
    db.update(exercises).set({ muscleGroups: ["QUADS", "GLUTES"], muscles: ["QUADS", "GLUTES"], primaryMuscles: ["QUADS"] }).where(eq(exercises.id, "squat")).run();
    db.update(exercises).set({ muscleGroups: ["QUADS", "GLUTES"], muscles: ["QUADS", "GLUTE_MEDIUS"], primaryMuscles: ["QUADS", "GLUTE_MEDIUS"], equipment: "FREE_WEIGHT" }).where(eq(exercises.id, "lunge")).run();
    await renderThemed(<StatsExerciseScreen exerciseId="squat" />);
    const page = within(screen.getByTestId("exercise-page-versions"));
    expect(page.getByText("Alternatywy")).toBeOnTheScreen();
    expect(page.getByText("Inne ćwiczenia na te same mięśnie")).toBeOnTheScreen();
    expect(page.getByTestId("exercise-alternative-lunge")).toHaveTextContent("WykrokiWolny ciężarNogiPośladki");
    expect(page.queryByTestId("exercise-alternative-bench")).toBeNull();
    expect(page.queryByText("Inne wersje")).toBeNull();
    await fireEvent.press(page.getByTestId("exercise-alternative-lunge"));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/stats-exercise", params: { id: "lunge" } });
  });
  it("'Wersje' says so when there are no versions and no alternatives (#304)", async () => {
    const { db } = world();
    seedExercise(db, "neck", "Kark");
    seedExercise(db, "bench", "Wyciskanie");
    db.update(exercises).set({ muscleGroups: ["NECK"], muscles: ["NECK"], primaryMuscles: ["NECK"] }).where(eq(exercises.id, "neck")).run();
    await renderThemed(<StatsExerciseScreen exerciseId="neck" />);
    expect(within(screen.getByTestId("exercise-page-versions")).getByText("Brak innych wersji i alternatyw.")).toBeOnTheScreen();
  });
  it("'Inne wersje' lists the visible exercises of the same family and opens them; hidden without any", async () => {
    const { db } = world();
    seedExercise(db, "bar", "Wyciskanie sztangi");
    seedExercise(db, "machine", "Wyciskanie na maszynie");
    seedExercise(db, "foreign", "Cudza wersja", "other");
    seedExercise(db, "solo", "Samotne");
    for (const id of ["bar", "machine", "foreign"]) db.update(exercises).set({ familyId: "press" }).where(eq(exercises.id, id)).run();
    db.update(exercises).set({ equipment: "MACHINE" }).where(eq(exercises.id, "machine")).run();
    await renderThemed(<StatsExerciseScreen exerciseId="bar" />);
    expect(screen.getByText("Inne wersje")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-version-machine")).toHaveTextContent("Wyciskanie na maszynieMaszynaKlatka");
    expect(screen.getByText("Ten sam ruch na innym sprzęcie")).toBeOnTheScreen();
    expect(screen.queryByTestId("exercise-version-foreign")).toBeNull();
    expect(screen.queryByTestId("exercise-version-bar")).toBeNull();
    await fireEvent.press(screen.getByTestId("exercise-version-machine"));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/stats-exercise", params: { id: "machine" } });
  });
  it("no 'Inne wersje' without another version", async () => {
    const { db } = world();
    seedExercise(db, "solo", "Samotne");
    seedExercise(db, "other", "Inne");
    db.update(exercises).set({ familyId: "x" }).where(eq(exercises.id, "solo")).run();
    await renderThemed(<StatsExerciseScreen exerciseId="solo" />);
    expect(screen.queryByText("Inne wersje")).toBeNull();
  });
  it("no 'Edytuj' on a built-in exercise for a regular user", async () => {
    const { db } = world();
    seedExercise(db, "global", "Wyciskanie");
    await renderThemed(<StatsExerciseScreen exerciseId="global" />);
    expect(screen.queryByTestId("exercise-open-edit")).toBeNull();
  });
  it("single point still draws the chart", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-03-01", BENCH, [[60, 5]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("60 kg");
    expect(screen.getByTestId("chart-svg")).toBeOnTheScreen();
  });
  it("filters the chart by range and says when the range is empty (#124)", async () => {
    jest.useFakeTimers({
      doNotFake: ["nextTick", "setImmediate", "setTimeout", "setInterval", "queueMicrotask"],
    });
    jest.setSystemTime(new Date("2026-04-05T12:00:00.000Z"));
    try {
      const { db, ctx } = world();
      seedExercise(db, BENCH, "Wyciskanie");
      day(ctx, "2026-03-01", BENCH, [[100, 5]]);
      day(ctx, "2026-03-08", BENCH, [[60, 12]]);
      await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
      expect(screen.getAllByTestId("chart-date")).toHaveLength(4);
      await fireEvent.press(screen.getByTestId("stats-range-1M"));
      expect(screen.getAllByTestId("chart-date")).toHaveLength(1);
      jest.setSystemTime(new Date("2026-06-01T12:00:00.000Z"));
      await fireEvent.press(screen.getByTestId("stats-range-3M"));
      await fireEvent.press(screen.getByTestId("stats-range-1M"));
      expect(screen.getByText("Brak treningów w tym okresie")).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });
  it("tapping the chart opens it enlarged with point values (#124)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-03-01", BENCH, [[100, 5]]);
    day(ctx, "2026-03-08", BENCH, [[60, 12]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.queryByTestId("chart-svg-expanded")).toBeNull();
    await fireEvent.press(screen.getByTestId("chart-open"));
    expect(screen.getByTestId("chart-svg-expanded")).toBeOnTheScreen();
    expect(screen.getAllByTestId("chart-value")).toHaveLength(2);
  });
  it("scrubbing shows the nearest point's date and value and hides on release (#152)", async () => {
    const { db, ctx } = world();
    seedExercise(db, BENCH, "Wyciskanie");
    day(ctx, "2026-03-01", BENCH, [[100, 5]]);
    day(ctx, "2026-03-08", BENCH, [[60, 12]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    // 300 x 180 box for the 100 x 60 viewBox: 3 dp per unit, no letterboxing.
    await fireEvent(screen.getByTestId("chart-scrub-area"), "layout", {
      nativeEvent: { layout: { width: 300, height: 180 } },
    });
    expect(screen.queryByTestId("chart-scrub")).toBeNull();
    await act(async () => mockPan.config.onActivate({ x: 60 }));
    expect(readout()).toBe("1 mar 2026 · 100 kg");
    await act(async () => mockPan.config.onUpdate({ x: 270 }));
    expect(readout()).toBe("8 mar 2026 · 60 kg");
    await act(async () => mockPan.config.onFinalize());
    expect(screen.queryByTestId("chart-scrub")).toBeNull();
  });
});

describe("StatsExerciseScreen machines (#304)", () => {
  const CABLE = "cable";
  function onMachine(ctx: Ctx, date: string, gymId: string, gymMachineId: string | null, weight: number, usualRatio = false) {
    const w = createWorkout(ctx, { workoutDate: `${date}T12:00:00.000Z`, gymId });
    const item = addItem(ctx, w.id, CABLE, { gymMachineId, usualRatio });
    addSet(ctx, item.id, { weight, repetitions: 10 });
    completeWorkout(ctx, w.id, 100);
  }
  function cableWorld() {
    const w = world();
    seedExercise(w.db, CABLE, "Wyciąg");
    w.db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, CABLE)).run();
    const gym = createGym(w.ctx, { name: "Dom" });
    return { ...w, gym };
  }

  it("one machine: no 'Maszyny' tab and the Trend as before", async () => {
    const { ctx, gym } = cableWorld();
    onMachine(ctx, "2026-03-01", gym.id, null, 40);
    onMachine(ctx, "2026-03-08", gym.id, null, 42.5);
    await renderThemed(<StatsExerciseScreen exerciseId={CABLE} />);
    expect(screen.getByTestId("exercise-tab-versions")).toBeOnTheScreen();
    expect(screen.queryByTestId("exercise-tab-machines")).toBeNull();
    expect(screen.queryByTestId("trend-skipped")).toBeNull();
  });

  it("every session 'same as usual': no 'Maszyny' tab and no crash", async () => {
    const { ctx, gym } = cableWorld();
    const gate = createMachine(ctx, { gymId: gym.id, name: "Brama szeroka" });
    onMachine(ctx, "2026-03-01", gym.id, null, 40, true);
    onMachine(ctx, "2026-03-08", gym.id, gate.id, 40, true);
    await renderThemed(<StatsExerciseScreen exerciseId={CABLE} />);
    expect(screen.getByTestId("exercise-tab-versions")).toBeOnTheScreen();
    expect(screen.queryByTestId("exercise-tab-machines")).toBeNull();
  });

  it("cards per machine with their status, and the Trend converted to the usual machine", async () => {
    const { ctx, gym } = cableWorld();
    const gate = createMachine(ctx, { gymId: gym.id, name: "Brama szeroka" });
    const narrow = createMachine(ctx, { gymId: gym.id, name: "Brama wąska" });
    // Standard 30 kg (4 sessions, the usual one); the gate 15 kg next to it 3 times: factor 2, known.
    for (const d of ["2026-03-01", "2026-03-22", "2026-04-12", "2026-05-10"]) onMachine(ctx, d, gym.id, null, 30);
    for (const d of ["2026-03-11", "2026-04-01", "2026-05-20"]) onMachine(ctx, d, gym.id, gate.id, 15);
    // Far from any standard session: no ratio yet.
    onMachine(ctx, "2026-01-01", gym.id, narrow.id, 30);
    await renderThemed(<StatsExerciseScreen exerciseId={CABLE} />);

    const page = within(screen.getByTestId("exercise-page-machines"));
    expect(screen.getByTestId("exercise-tab-machines")).toHaveTextContent("Maszyny");
    const cards = page.getAllByTestId(/^machine-card-/).map((c) => c.props.testID);
    expect(cards).toEqual([`machine-card-g:${gym.id}`, `machine-card-m:${gate.id}`, `machine-card-m:${narrow.id}`]);
    expect(page.getByTestId(`machine-badge-g:${gym.id}`)).toHaveTextContent("Twoja zwykła");
    expect(page.getByTestId(`machine-badge-m:${gate.id}`)).toHaveTextContent("Przełożenie znane");
    expect(page.getByTestId(`machine-badge-m:${narrow.id}`)).toHaveTextContent("Przełożenie jeszcze nieznane");
    const gateCard = within(page.getByTestId(`machine-card-m:${gate.id}`));
    expect(gateCard.getByText("Brama szeroka · Dom")).toBeOnTheScreen();
    expect(gateCard.getByText("≈ 2,0× względem Standardowa · Dom, ±6%")).toBeOnTheScreen();
    expect(gateCard.getByText("Treningi: 3")).toBeOnTheScreen();
    expect(gateCard.getByText("Ostatnio: 15 kg × 10")).toBeOnTheScreen();
    expect(gateCard.getByText("Najlepszy szacowany 1RM: 20 kg")).toBeOnTheScreen();
    expect(gateCard.getByText("30 kg na Standardowa · Dom ≈ 15 kg tutaj")).toBeOnTheScreen();
    expect(within(page.getByTestId(`machine-card-m:${narrow.id}`)).queryByText(/tutaj/)).toBeNull();
    expect(within(page.getByTestId(`machine-card-g:${gym.id}`)).queryByText(/względem/)).toBeNull();
    expect(page.getByText(/Przełożenie liczymy z Twoich treningów/)).toBeOnTheScreen();

    // The newest session (gate, 15 kg) counts as 30 kg; the unknown machine is shown unconverted as a hollow dot (ADR 037).
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("30 kg");
    expect(screen.getAllByTestId("chart-unknown-point")).toHaveLength(1);
    expect(screen.getByTestId("trend-unknown")).toHaveTextContent(
      "Puste kropki: 1 trening na maszynach bez znanego przełożenia, bez przeliczenia (patrz Maszyny).",
    );
    expect(screen.queryByTestId("trend-skipped")).toBeNull();
    // Scrubbing onto it (the oldest point, at the left edge) names the machine.
    await fireEvent(screen.getByTestId("chart-scrub-area"), "layout", { nativeEvent: { layout: { width: 300, height: 180 } } });
    await act(async () => mockPan.config.onActivate({ x: 54 }));
    expect(readout()).toBe("1 sty 2026 · 30 kg");
    const unknownLine = screen.getByTestId("chart-scrub-unknown").children[0] as unknown as { props: { content: string } };
    expect(unknownLine.props.content).toBe("Brama wąska · Dom · przelicznik nieznany");
    // Tiles follow the converted line: the record is the first standard session, not the unknown machine's.
    expect(screen.getByTestId("insight-since-record")).toHaveTextContent("Od rekordu6 treningów");
  });
});

describe("StatsExerciseScreen bodyweight exercise (ADR 039)", () => {
  const PULL_UP = "aaaaaaaa-0000-4000-8000-000000000009";
  function pullUps() {
    const w = world();
    seedExercise(w.db, PULL_UP, "Podciąganie");
    w.db.update(exercises).set({ equipment: "BODYWEIGHT" }).where(eq(exercises.id, PULL_UP)).run();
    return w;
  }

  it("counts the logged body weight in the 1RM; the record is the added load × reps", async () => {
    const { ctx } = pullUps();
    setBodyWeight(ctx, "2026-03-01", 80);
    day(ctx, "2026-03-01", PULL_UP, [[0, 10], [10, 8]]);
    await renderThemed(<StatsExerciseScreen exerciseId={PULL_UP} />);
    expect(screen.getByText("Rekord")).toBeOnTheScreen();
    expect(screen.getByText("+10 kg × 8")).toBeOnTheScreen();
    expect(screen.getByText("114 kg")).toBeOnTheScreen();
    expect(screen.queryByTestId("e1rm-body-weight-hint")).toBeNull();
    expect(screen.queryByTestId("e1rm-body-weight-stale")).toBeNull();
  });

  it("with an empty log shows no 1RM and a hint opening the Waga screen; 0 kg records reps", async () => {
    const { ctx } = pullUps();
    day(ctx, "2026-03-01", PULL_UP, [[0, 8], [0, 12]]);
    await renderThemed(<StatsExerciseScreen exerciseId={PULL_UP} />);
    expect(screen.getAllByText("12 powt.").length).toBeGreaterThan(0); // "Rekord" tile + "Na siłowniach"
    expect(screen.getByText("Szac. 1RM").parent).toHaveTextContent("Szac. 1RMbrak");
    await fireEvent.press(screen.getByText("Dodaj wagę ciała, żeby liczyć 1RM"));
    expect(mockRouter.push).toHaveBeenCalledWith("/weight");
  });

  it("says when the newest session's body weight is old", async () => {
    const { ctx } = pullUps();
    setBodyWeight(ctx, "2026-01-01", 80);
    day(ctx, "2026-03-08", PULL_UP, [[0, 8]]);
    await renderThemed(<StatsExerciseScreen exerciseId={PULL_UP} />);
    expect(screen.getByTestId("e1rm-body-weight-stale")).toHaveTextContent("1RM liczone z wagi sprzed 66 dni");
  });
});

describe("StatsScreen weekly charts (#343)", () => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  it("shows the sets per primary muscle group of the last 4 weeks", async () => {
    const { ctx } = world();
    seedExercise(ctx.db, BENCH, "Wyciskanie");
    day(ctx, ago(1), BENCH, [[60, 8], [60, 8]]);
    day(ctx, ago(20), BENCH, [[60, 8]]);
    await renderThemed(<StatsScreen />);
    expect(screen.getByText("Partie z 4 tygodni")).toBeOnTheScreen();
    expect(screen.queryByText("Objętość tygodniowa")).toBeNull();
    const row = within(screen.getAllByTestId("muscle-row")[0]!);
    expect(row.getByText("Klatka piersiowa")).toBeOnTheScreen();
    expect(row.getByText("3")).toBeOnTheScreen();
  });

  it("says so when the last weeks have no workouts", async () => {
    const { ctx } = world();
    seedExercise(ctx.db, BENCH, "Wyciskanie");
    day(ctx, ago(100), BENCH, [[60, 8]]);
    await renderThemed(<StatsScreen />);
    expect(screen.getByText("Brak treningów w ostatnich 4 tygodniach.")).toBeOnTheScreen();
  });
});

describe("gym filter and results per gym (#304, #335, #351)", () => {
  const CABLE = "cable";
  function at(ctx: Ctx, date: string, ex: string, gymId: string | null, sets: Array<[number, number]>, machine: string | null = null) {
    const w = createWorkout(ctx, { workoutDate: `${date}T12:00:00.000Z`, gymId });
    const item = addItem(ctx, w.id, ex, machine ? { gymMachineId: machine, usualRatio: false } : undefined);
    sets.forEach(([weight, repetitions]) => addSet(ctx, item.id, { weight, repetitions }));
    completeWorkout(ctx, w.id, 100);
  }
  function gymWorld() {
    const w = world();
    seedExercise(w.db, BENCH, "Wyciskanie");
    seedExercise(w.db, CABLE, "Wyciąg");
    w.db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, CABLE)).run();
    const home = createGym(w.ctx, { name: "Dom" });
    const club = createGym(w.ctx, { name: "Fitness Klub" });
    return { ...w, home, club };
  }

  it("the switch at the chart shows tiles, chart and history in lb (ADR 086)", async () => {
    const kv = new Map<string, string>();
    setProgressionStore({ getItemSync: (k: string) => kv.get(k) ?? null, setItemSync: (k: string, v: string) => void kv.set(k, v) } as Parameters<typeof setProgressionStore>[0]);
    const { ctx, home } = gymWorld();
    at(ctx, "2026-03-01", BENCH, home.id, [[100, 5]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getAllByText("100 kg").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId("stats-unit-lb"));
    expect(screen.getAllByText("220,5 lb").length).toBeGreaterThan(1);
    expect(screen.getByTestId("stats-session")).toHaveTextContent(/220,5 lb × 5/);
    expect(screen.queryByText(/ kg/)).toBeNull();
    setProgressionStore(null);
  });

  it("one gym: no filter, but 'Na siłowniach' lists it (#351)", async () => {
    const { ctx, home } = gymWorld();
    at(ctx, "2026-03-01", BENCH, home.id, [[100, 5]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.queryByTestId("gym-filter")).toBeNull();
    expect(within(screen.getByTestId(`gym-result-g:${home.id}`)).getByText("Dom")).toBeOnTheScreen();
    expect(screen.getByTestId(`gym-result-g:${home.id}`)).toHaveTextContent("DomOstatnio: 100 kg × 5 · 1 mar 2026Najlepsza seria: 100 kg × 5 · 1 mar 2026");
  });

  it("one dropdown pill shows the current gym; opening lists 'Wszystkie siłownie' + each gym; a gym narrows records and history, 'Na siłowniach' keeps every gym", async () => {
    const { ctx, home, club } = gymWorld();
    at(ctx, "2026-03-01", BENCH, home.id, [[100, 5], [80, 8]]);
    at(ctx, "2026-03-08", BENCH, club.id, [[60, 10]]);
    at(ctx, "2026-03-15", BENCH, home.id, [[110, 3]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByTestId("gym-filter")).toHaveTextContent("Wszystkie");
    expect(screen.getByTestId("gym-filter").props.accessibilityLabel).toBe("Siłownia: Wszystkie siłownie");
    // #381: the pill shares the row with the section tabs (same parent)
    expect(screen.getByTestId("gym-filter").parent).toBe(screen.getByTestId(/^exercise-tabs-/).parent);
    // #400: narrow, stretched to the tab strip's height and dressed like it (pill in the default theme)
    const stripBg = StyleSheet.flatten(screen.getByTestId("exercise-tabs-pill").props.style).backgroundColor;
    expect(stripBg).toBeTruthy();
    expect(screen.getByTestId("gym-filter")).toHaveStyle({ maxWidth: 96, backgroundColor: stripBg });
    expect(StyleSheet.flatten(screen.getByTestId("gym-filter").parent!.props.style).alignItems).toBe("stretch");
    expect(screen.queryByTestId("gym-filter-list")).toBeNull();
    await fireEvent.press(screen.getByTestId("gym-filter"));
    expect(screen.getByTestId("gym-filter-all")).toHaveTextContent("Wszystkie siłownie");
    expect(screen.getByTestId(`gym-filter-${home.id}`)).toHaveTextContent("Dom");
    expect(screen.getByTestId(`gym-filter-${club.id}`)).toHaveTextContent("Fitness Klub");
    expect(screen.getByTestId("gym-filter-all")).toBeChecked();
    expect(screen.getAllByTestId("stats-session")).toHaveLength(3);
    const records = () => within(screen.getByTestId("exercise-page-records"));
    expect(records().getByText("110 kg")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`gym-filter-${club.id}`));
    expect(screen.queryByTestId("gym-filter-list")).toBeNull();
    expect(screen.getByTestId("gym-filter")).toHaveTextContent("Fitness Klub");
    expect(screen.getAllByTestId("stats-session")).toHaveLength(1);
    expect(within(screen.getByTestId("stats-session")).getByText("60 kg × 10")).toBeOnTheScreen();
    expect(records().queryByText("110 kg")).toBeNull();
    expect(records().getByText("60 kg")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^gym-result-/)).toHaveLength(2);
    await fireEvent.press(screen.getByTestId("gym-filter"));
    await fireEvent.press(screen.getByTestId(`gym-filter-${home.id}`));
    expect(screen.getAllByTestId("stats-session")).toHaveLength(2);
    await fireEvent.press(screen.getByTestId("gym-filter"));
    await fireEvent.press(screen.getByTestId("gym-filter-all"));
    expect(screen.getAllByTestId("stats-session")).toHaveLength(3);
    expect(screen.getByTestId("gym-filter")).toHaveTextContent("Wszystkie");
  });

  it("machine exercise: a card per machine, the machine's gym counts, the 'Maszyny' tab stays whole", async () => {
    const { ctx, home, club } = gymWorld();
    const one = createMachine(ctx, { gymId: home.id, name: "Wyciąg 1" });
    const two = createMachine(ctx, { gymId: home.id, name: "Wyciąg 2" });
    at(ctx, "2026-03-01", CABLE, home.id, [[40, 10]], one.id);
    at(ctx, "2026-03-08", CABLE, home.id, [[30, 12]], two.id);
    // Workout at the club, but the machine belongs to the home gym.
    at(ctx, "2026-03-15", CABLE, club.id, [[45, 8]], one.id);
    at(ctx, "2026-03-22", CABLE, club.id, [[20, 12]]);
    await renderThemed(<StatsExerciseScreen exerciseId={CABLE} />);
    expect(screen.getByTestId(`gym-result-m:${one.id}`)).toHaveTextContent("Dom · Wyciąg 1Ostatnio: 45 kg × 8 · 15 mar 2026Najlepsza seria: 45 kg × 8 · 15 mar 2026");
    expect(screen.getByTestId(`gym-result-m:${two.id}`)).toHaveTextContent("Dom · Wyciąg 2Ostatnio: 30 kg × 12 · 8 mar 2026Najlepsza seria: 30 kg × 12 · 8 mar 2026");
    expect(screen.getByTestId(`gym-result-g:${club.id}`)).toHaveTextContent("Fitness KlubOstatnio: 20 kg × 12 · 22 mar 2026Najlepsza seria: 20 kg × 12 · 22 mar 2026");
    await fireEvent.press(screen.getByTestId("gym-filter"));
    await fireEvent.press(screen.getByTestId(`gym-filter-${club.id}`));
    expect(screen.getAllByTestId("stats-session")).toHaveLength(1);
    await fireEvent.press(screen.getByTestId("gym-filter"));
    await fireEvent.press(screen.getByTestId(`gym-filter-${home.id}`));
    expect(screen.getAllByTestId("stats-session")).toHaveLength(3);
    expect(screen.getByTestId("exercise-tab-machines")).toBeOnTheScreen();
  });

  it("a bodyweight set without a load reads as reps", async () => {
    const { ctx, home, db } = gymWorld();
    db.update(exercises).set({ equipment: "BODYWEIGHT" }).where(eq(exercises.id, BENCH)).run();
    at(ctx, "2026-03-01", BENCH, home.id, [[0, 12]]);
    await renderThemed(<StatsExerciseScreen exerciseId={BENCH} />);
    expect(screen.getByTestId(`gym-result-g:${home.id}`)).toHaveTextContent("DomOstatnio: 12 powt. · 1 mar 2026Najlepsza seria: 12 powt. · 1 mar 2026");
  });

  it("GymWeightsScreen: newest gym first, a gym can be picked, rows open the exercise, one row per machine", async () => {
    const { ctx, home, club } = gymWorld();
    const one = createMachine(ctx, { gymId: home.id, name: "Wyciąg 1" });
    const two = createMachine(ctx, { gymId: home.id, name: "Wyciąg 2" });
    at(ctx, "2026-03-01", BENCH, home.id, [[100, 5]]);
    at(ctx, "2026-03-02", CABLE, home.id, [[40, 10]], one.id);
    at(ctx, "2026-03-03", CABLE, home.id, [[30, 12]], two.id);
    at(ctx, "2026-03-08", BENCH, club.id, [[60, 10]]);
    await renderThemed(<GymWeightsScreen />);
    expect(screen.queryByTestId("gym-weights-picker-all")).toBeNull();
    expect(screen.getByTestId("gym-weights-row-" + BENCH + "-g:" + club.id)).toHaveTextContent("WyciskanieOstatnio: 60 kg × 10 · 8 mar 2026Najlepsza seria: 60 kg × 10 · 8 mar 2026");
    expect(screen.queryByTestId(`gym-weights-row-${CABLE}-m:${one.id}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`gym-weights-picker-${home.id}`));
    expect(screen.getByTestId(`gym-weights-row-${CABLE}-m:${one.id}`)).toHaveTextContent("Wyciąg · Wyciąg 1Ostatnio: 40 kg × 10 · 2 mar 2026Najlepsza seria: 40 kg × 10 · 2 mar 2026");
    expect(screen.getByTestId(`gym-weights-row-${CABLE}-m:${two.id}`)).toHaveTextContent("Wyciąg · Wyciąg 2Ostatnio: 30 kg × 12 · 3 mar 2026Najlepsza seria: 30 kg × 12 · 3 mar 2026");
    await fireEvent.press(screen.getByTestId(`gym-weights-row-${BENCH}-g:${home.id}`));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/stats-exercise", params: { id: BENCH } });
  });

  it("GymWeightsScreen without workouts says so", async () => {
    gymWorld();
    await renderThemed(<GymWeightsScreen />);
    expect(screen.getByText("Tu zobaczysz swoje ciężary")).toBeOnTheScreen();
  });
});
