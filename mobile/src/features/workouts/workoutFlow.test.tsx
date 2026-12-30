import { useEffect as mockUseEffect, useState as mockUseState } from "react";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { addExercisesWithPairs, addItem, addSet, completeWorkout, createPlan, createWorkout, getActiveWorkoutId, getWorkout } from "@/db/repositories";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { dismissRest, startRest } from "./restTimerStore";
import { startFromPlan } from "./startFromPlan";
import { WorkoutScreen } from "./WorkoutScreen";

jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null }));
jest.mock("react-native-keyboard-controller", () =>
  jest.requireActual("react-native-keyboard-controller/jest"),
);
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock("react-native-worklets", () => ({
  ...jest.requireActual("react-native-worklets"),
  scheduleOnRN: (fn: (...a: unknown[]) => void, ...a: unknown[]) => fn(...a),
}));
jest.mock("@/ui/haptics", () => ({ tapHaptic: () => undefined, successHaptic: () => undefined }));
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => undefined },
}));
const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  usePreventRemove: jest.fn(),
}));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
// Reads re-run after every write, like the live queries of the app.
const mockListeners = new Set<() => void>();
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => {
    const [, tick] = mockUseState(0);
    mockUseEffect(() => {
      const l = () => tick((n) => n + 1);
      mockListeners.add(l);
      return () => void mockListeners.delete(l);
    }, []);
    return read(mockWorld.ctx.db);
  },
  useAction: () => (run: (ctx: Ctx) => unknown) => {
    const result = run(mockWorld.ctx);
    mockListeners.forEach((l) => l());
    return result;
  },
  useSession: () => ({ session: { api: {} } }),
}));

let device: Map<string, string>;
beforeEach(() => {
  jest.useFakeTimers();
  device = new Map([["gymgate-rest-offered", "1"]]);
  setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
});
afterEach(() => {
  setProgressionStore(null);
  jest.useRealTimers();
});

/** A workout started from a plan of three exercises, three planned sets each. */
function started() {
  const w = setupWorld({});
  mockWorld.ctx = w.ctx;
  for (const [id, name] of [["e1", "Wyciskanie"], ["e2", "Rozpiętki"], ["e3", "Przysiad"], ["e4", "Uginanie"]]) seedExercise(w.db, id!, name!);
  const plan = createPlan(w.ctx, { name: "Klatka", exerciseIds: ["e1", "e2", "e3"], isPublic: false });
  const workout = startFromPlan(w.ctx, plan);
  addExercisesWithPairs(w.ctx, workout.id, ["e1", "e2", "e3"]);
  const itemId = (n: number) => getWorkout(w.db, workout.id)!.items[n - 1]!.id;
  const log = (n: number, times: number) => {
    for (let i = 0; i < times; i++) addSet(w.ctx, itemId(n), { weight: 50, repetitions: 5 });
  };
  return { ...w, workout, log };
}
const isOpen = (n: number) => screen.queryByTestId(`add-set-${n}`) !== null;
const saveSet = async (n: number) => {
  await fireEvent.press(screen.getByTestId(`add-set-${n}`));
  if (!screen.queryByTestId("draft-weight")) return;
  await fireEvent.changeText(screen.getByTestId("draft-weight"), "50");
  await fireEvent.changeText(screen.getByTestId("draft-reps"), "5");
  await fireEvent.press(screen.getByTestId("draft-confirm"));
};

describe("finishing a workout from a plan (ADR 089)", () => {
  const finish = () => fireEvent.press(screen.getByTestId("finish-workout"));

  it("asks when something of the plan is left, then 'Wróć do treningu' in the summary makes it active again", async () => {
    const { db, workout, log } = started();
    log(1, 3);
    log(2, 1);
    log(3, 3);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await finish();
    expect(screen.getByText("Do końca planu: 2 serie.")).toBeOnTheScreen();
    expect(getWorkout(db, workout.id)!.status).toBe("DRAFT");
    await fireEvent.press(screen.getByTestId("confirm-yes"));
    expect(getWorkout(db, workout.id)!.status).toBe("COMPLETED");
    expect(getActiveWorkoutId(db)).toBeNull();
    await fireEvent.press(screen.getByTestId("workout-summary-reopen"));
    expect(getWorkout(db, workout.id)!.status).toBe("DRAFT");
    expect(getActiveWorkoutId(db)).toBe(workout.id);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("does not ask when all is done", async () => {
    const { db, workout, log } = started();
    [1, 2, 3].forEach((n) => log(n, 3));
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await finish();
    expect(getWorkout(db, workout.id)!.status).toBe("COMPLETED");
    expect(screen.getByText("Trening zakończony")).toBeOnTheScreen();
  });
});

describe("a workout in progress leads from one exercise to the next (ADR 076)", () => {
  it("opens the first exercise at once; no banner while nothing of the plan is missing", async () => {
    const { workout } = started();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    expect([1, 2, 3].map(isOpen)).toEqual([true, false, false]);
    expect(screen.getByTestId("workout-progress")).toHaveTextContent("Zrobione: 0 z 3");
    expect(screen.queryByTestId("plan-add-next")).toBeNull();
  });

  it("coming back opens the first unfinished exercise", async () => {
    const { workout, log } = started();
    log(1, 3);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    expect([1, 2, 3].map(isOpen)).toEqual([false, true, false]);
    expect(screen.getByTestId("workout-progress")).toHaveTextContent("Zrobione: 1 z 3");
    // The day stands at the end of the name, so the name may take two lines and nothing stands beside it.
    expect(screen.getByTestId("workout-title").props.numberOfLines).toBe(2);
  });

  it("the last planned set opens the next exercise, a skipped one at the end; the last of all stays open", async () => {
    const { workout, log } = started();
    log(1, 2);
    log(3, 3);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    log(2, 2);
    await fireEvent.press(screen.getByTestId("workout-tab-2"));
    await saveSet(2);
    expect([1, 2, 3].map(isOpen)).toEqual([true, false, false]); // wraps round to the one left out
    await saveSet(1);
    expect(screen.getByTestId("workout-progress")).toHaveTextContent("Zrobione: 3 z 3");
    expect([1, 2, 3].map(isOpen)).toEqual([true, false, false]);
  });

  it("one exercise is on the screen; the tabs switch it and keep an unsaved note (ADR 109)", async () => {
    const { workout, log } = started();
    log(1, 3);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    const shown = () => [1, 2, 3].filter((n) => screen.queryByTestId(`item-header-${n}`) !== null);
    expect(shown()).toEqual([2]);
    expect(screen.getByTestId("workout-tab-1").props.accessibilityLabel).toBe("1. Wyciskanie, zrobione");
    expect(screen.getByTestId("workout-tab-2").props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId("item-header-2"));
    expect(shown()).toEqual([2]); // the only one cannot be closed
    expect(screen.getByTestId("workout-next")).toHaveTextContent("NastępnePrzysiad");
    expect(screen.getByTestId("workout-steps")).toHaveStyle({ marginBottom: 0 });
    device.set("gymgate-rest-timer", "1");
    await act(async () => startRest("w1")); // the countdown floats over the list: the buttons must scroll clear of it
    expect(screen.getByTestId("workout-steps")).toHaveStyle({ marginBottom: 60 });
    await act(async () => dismissRest());
    await fireEvent.press(screen.getByTestId("workout-next"));
    expect(shown()).toEqual([3]);
    expect(screen.queryByTestId("workout-next")).toBeNull(); // the last one
    await fireEvent.press(screen.getByTestId("workout-prev"));
    expect(shown()).toEqual([2]);
    await fireEvent.press(screen.getByTestId("item-more-2"));
    await fireEvent.press(screen.getByTestId("item-note-2"));
    await fireEvent.changeText(screen.getByPlaceholderText("Wpisz notatkę…"), "wąsko");
    await fireEvent.press(screen.getByTestId("workout-tab-1"));
    expect(shown()).toEqual([1]);
    await fireEvent.press(screen.getByTestId("workout-tab-2"));
    expect(screen.getByDisplayValue("wąsko")).toBeOnTheScreen();
  });

  it("'Pomiń ćwiczenie' skips an exercise of the plan without a set, so it is not offered again (#653)", async () => {
    const { db, workout, log } = started();
    log(2, 1);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("workout-tab-2"));
    await fireEvent.press(screen.getByTestId("item-more-2"));
    expect(screen.getByTestId("item-delete-2")).toHaveTextContent("Usuń ćwiczenie"); // it has a set
    await fireEvent.press(screen.getByTestId("item-more-cancel-2"));
    await fireEvent.press(screen.getByTestId("workout-tab-1"));
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-delete-1")).toHaveTextContent("Pomiń ćwiczenie");
    await fireEvent.press(screen.getByTestId("item-delete-1"));
    expect(screen.getByText("Pominięto ćwiczenie")).toBeOnTheScreen();
    await act(async () => void jest.advanceTimersByTime(6000));
    expect(getWorkout(db, workout.id)!.items.map((i) => i.exerciseId)).toEqual(["e2", "e3"]);
    expect(getWorkout(db, workout.id)!.skippedPlanExerciseIds).toEqual(["e1"]);
    expect(screen.queryByTestId("plan-add-next")).toBeNull();
  });

  it("'Zobacz historię' shows the earlier workouts, only when there are any (#657)", async () => {
    const { ctx, workout } = started();
    const earlier = createWorkout(ctx, { workoutName: "Wcześniej", workoutDate: "2026-01-05T10:00:00.000Z" });
    addItem(ctx, earlier.id, "e1");
    addSet(ctx, getWorkout(ctx.db, earlier.id)!.items[0]!.id, { weight: 62.5, repetitions: 8 });
    completeWorkout(ctx, earlier.id, 1800);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByTestId("item-history-1"));
    await act(async () => void jest.advanceTimersByTime(1000));
    expect(screen.getByTestId("stats-session")).toHaveTextContent(/62,5 kg × 8/);
  });

  it("an exercise added later opens by itself", async () => {
    const { workout } = started();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await act(async () => {
      addItem(mockWorld.ctx, workout.id, "e4");
      mockListeners.forEach((l) => l());
    });
    expect([1, 2, 3, 4].map(isOpen)).toEqual([false, false, false, true]);
  });

  it("'⋯' opens the notes, the plan's exercises and the delete question once the menu is gone", async () => {
    const { workout } = started();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("workout-more"));
    expect(screen.getByTestId("plan-progress-button")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("workout-delete"));
    await act(async () => jest.advanceTimersByTime(500));
    expect(screen.getByText("Usunąć trening?")).toBeOnTheScreen();
  });
});

describe("the rest timer is offered once per device (ADR 076)", () => {
  it("after the first saved set; the next set takes it away and it never comes back", async () => {
    device.delete("gymgate-rest-offered");
    const { workout } = started();
    const view = await renderThemed(<WorkoutScreen id={workout.id} />);
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    await saveSet(1);
    expect(screen.getByTestId("rest-offer")).toBeOnTheScreen();
    await saveSet(1);
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    await saveSet(1);
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    expect(device.get("gymgate-rest-timer")).toBeUndefined();
    await view.unmount();
  });

  it("'Włącz' turns it on and counts from the set; 'Nie, dzięki' closes it", async () => {
    device.delete("gymgate-rest-offered");
    const { workout } = started();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await saveSet(1);
    await act(async () => jest.advanceTimersByTime(10_000));
    await fireEvent.press(screen.getByTestId("rest-offer-yes"));
    expect(device.get("gymgate-rest-timer")).toBe("1");
    expect(screen.getByTestId("rest-timer-time")).toHaveTextContent("1:20");
    expect(screen.queryByTestId("rest-offer")).toBeNull();
  });

  it("not when the timer was already switched off in the settings", async () => {
    device.delete("gymgate-rest-offered");
    device.set("gymgate-rest-timer", "0");
    const { workout } = started();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await saveSet(1);
    expect(screen.queryByTestId("rest-offer")).toBeNull();
  });
});

describe("an empty workout from a plan: all at once or one by one (ADR 083)", () => {
  function empty() {
    const w = setupWorld();
    mockWorld.ctx = w.ctx;
    for (const [id, name] of [["e1", "Wyciskanie"], ["e2", "Rozpiętki"], ["e3", "Przysiad"]]) seedExercise(w.db, id!, name!);
    const plan = createPlan(w.ctx, { name: "Klatka", exerciseIds: ["e1", "e2", "e3"], isPublic: false });
    const workout = startFromPlan(w.ctx, plan);
    return { ...w, workout, ids: () => getWorkout(w.db, workout.id)!.items.map((i) => i.exerciseId) };
  }

  it("two quick taps on 'Dodaj wszystkie' add each exercise once", async () => {
    const { workout, ids } = empty();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    expect(screen.queryByTestId("plan-add-next")).toBeNull();
    const press = screen.getByTestId("plan-empty-add-all");
    // Both taps land before the screen is drawn again.
    await act(async () => {
      press.props.onClick();
      press.props.onClick();
    });
    expect(ids()).toEqual(["e1", "e2", "e3"]);
    expect(isOpen(1)).toBe(true);
  });

  it("'Po kolei' opens the first exercise, the bar counts the whole plan and the banner has the next one", async () => {
    const { workout, ids } = empty();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    expect(screen.getByText(/Pierwsze: Wyciskanie/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-empty-add-next"));
    expect(ids()).toEqual(["e1"]);
    expect(isOpen(1)).toBe(true);
    expect(screen.getByTestId("workout-progress")).toHaveTextContent("Zrobione: 0 z 3");
    await fireEvent.press(screen.getByTestId("plan-add-next"));
    expect(ids()).toEqual(["e1", "e2"]);
  });

  it("the banner stands under the exercise being done, and on top once it is (ADR 090)", async () => {
    const { ctx, db, workout } = empty();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("plan-empty-add-next"));
    const drawn = () => JSON.stringify(screen.toJSON());
    expect(screen.getByTestId("plan-banner-quiet")).toBeOnTheScreen();
    expect(drawn().indexOf('"plan-banner-quiet"')).toBeGreaterThan(drawn().indexOf('"item-header-1"'));
    const item = getWorkout(db, workout.id)!.items[0]!.id;
    await act(async () => {
      for (let i = 0; i < 3; i++) addSet(ctx, item, { weight: 50, repetitions: 5 });
      mockListeners.forEach((l) => l());
    });
    expect(screen.queryByTestId("plan-banner-quiet")).toBeNull();
    expect(drawn().indexOf('"plan-banner"')).toBeLessThan(drawn().indexOf('"item-header-1"'));
  });
});
