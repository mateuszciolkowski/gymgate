import { useEffect as mockUseEffect, useState as mockUseState } from "react";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { addExercisesWithPairs, addItem, addSet, completeWorkout, createWorkout, deleteItem, getWorkout, setExerciseTimed } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { SET_COUNT_STORAGE_KEY } from "@/domain/setCount";
import { proposedSet } from "@/features/liveActivity/content";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { dismissRest, startRest, useRestTimer } from "./restTimerStore";
import { endSetCount, restoreSetCount, useSetCountOfWorkout } from "./setCountStore";
import { WorkoutScreen } from "./WorkoutScreen";

jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null }));
jest.mock("react-native-keyboard-controller", () => jest.requireActual("react-native-keyboard-controller/jest"));
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock("react-native-worklets", () => ({
  ...jest.requireActual("react-native-worklets"),
  scheduleOnRN: (fn: (...a: unknown[]) => void, ...a: unknown[]) => fn(...a),
}));
const mockSignal = jest.fn();
jest.mock("@/ui/haptics", () => ({ tapHaptic: () => undefined, successHaptic: () => undefined, signalEnd: () => mockSignal() }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() }),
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
  // With React's microtasks faked too, jest loops for ever once a timer unmounts something that has one.
  jest.useFakeTimers({ doNotFake: ["queueMicrotask", "setImmediate"] });
  mockSignal.mockClear();
  device = new Map([["gymgate-rest-offered", "1"]]);
  setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
});
afterEach(async () => {
  await act(async () => {
    endSetCount();
    dismissRest();
  });
  setProgressionStore(null);
  jest.useRealTimers();
});

/** Bench and a plank measured in time; `before` = seconds of the plank sets of the last workout, `kg` their weight. */
function started(before: number[] = [], kg = 0) {
  const w = setupWorld({});
  mockWorld.ctx = w.ctx;
  seedExercise(w.db, "bench", "Wyciskanie");
  seedExercise(w.db, "plank", "Plank");
  setExerciseTimed(w.ctx, "plank", true);
  if (before.length > 0) {
    const old = createWorkout(w.ctx);
    const item = addItem(w.ctx, old.id, "plank");
    for (const durationSeconds of before) addSet(w.ctx, item.id, { weight: kg, repetitions: 0, durationSeconds });
    completeWorkout(w.ctx, old.id, 60);
  }
  const workout = createWorkout(w.ctx);
  addExercisesWithPairs(w.ctx, workout.id, ["plank", "bench"]);
  const plank = () => getWorkout(w.db, workout.id)!.items.find((i) => i.exerciseId === "plank")!;
  return { ...w, workout, plank, sets: () => plank().sets.map((s) => [Number(s.weight), s.repetitions, s.durationSeconds]) };
}
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
/** "Licz czas", then "Start" with the target it offers. */
const startCounting = async () => {
  await press("timed-count-open");
  await press("timed-start");
};
const target = () => screen.getByTestId("timed-goal").props.value;
const later = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const time = () => screen.getByTestId("timed-count").props.children;
function Ends() {
  useSetCountOfWorkout();
  return null;
}

describe("a set done for time (#591)", () => {
  it("counts up past the last time with one signal at the mark; 'Stop' saves the seconds and the last weight", async () => {
    const w = started([45, 40], 5);
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    expect(screen.getByTestId("timed-last")).toHaveTextContent("Ostatnio 5 kg · 0:45");
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    await startCounting();
    expect(time()).toBe("0:00");
    await later(44_000);
    expect(screen.queryByTestId("timed-over")).toBeNull();
    expect(mockSignal).not.toHaveBeenCalled();
    await later(11_000);
    expect([time(), screen.getByTestId("timed-over").props.children]).toEqual(["0:55", "+0:10"]);
    expect(mockSignal).toHaveBeenCalledTimes(1);
    await press("timed-stop");
    expect(w.sets()).toEqual([[5, 0, 55]]);
    // The next set has its own time to reach.
    expect(screen.getByTestId("timed-last")).toHaveTextContent("Ostatnio 5 kg · 0:40");
  });

  it("'Licz czas' only opens the target, 0:30 the first time; nothing counts until 'Start'", async () => {
    const w = started();
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    expect(screen.queryByTestId("timed-last")).toBeNull();
    await press("timed-count-open");
    await later(5000);
    expect(target()).toBe("0:30");
    expect(screen.queryByTestId("timed-count")).toBeNull();
    expect(device.get(SET_COUNT_STORAGE_KEY) ?? "").toBe("");
    await press("timed-start");
    expect(time()).toBe("0:00");
    expect(screen.getByText("cel 0:30")).toBeOnTheScreen();
    await press("timed-cancel");
    expect(screen.getByTestId("timed-count-open")).toBeOnTheScreen();
    expect(w.sets()).toEqual([]);
  });

  it("the target is stepped or typed, from 0:05 to 60:00; 'Stop' saves the time held, not the target", async () => {
    const w = started([8]);
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    await press("timed-count-open");
    expect(target()).toBe("0:08");
    await press("timed-goal-minus");
    expect(target()).toBe("0:05");
    await press("timed-goal-plus");
    expect(target()).toBe("0:10");
    await fireEvent(screen.getByTestId("timed-goal"), "focus");
    await press("num-pad-4");
    await press("timed-start");
    expect(screen.getByText("Wpisz czas od 5 sekund do 60 minut")).toBeOnTheScreen();
    await press("num-pad-5");
    expect(target()).toBe("0:45");
    await press("timed-start");
    expect(screen.getByText("cel 0:45")).toBeOnTheScreen();
    await later(20_000);
    await press("timed-stop");
    expect(w.sets()).toEqual([[0, 0, 20]]);
  });

  it("a target not started yet survives closing the app; 'Anuluj' forgets it", async () => {
    const w = started([45]);
    const first = await renderThemed(<WorkoutScreen id={w.workout.id} />);
    await press("timed-count-open");
    await press("timed-goal-plus");
    await first.unmount();
    const again = await renderThemed(<WorkoutScreen id={w.workout.id} />);
    expect(target()).toBe("0:50");
    await press("timed-goal-cancel");
    await again.unmount();
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    expect(screen.queryByTestId("timed-goal")).toBeNull();
    expect(screen.getByTestId("timed-count-open")).toBeOnTheScreen();
  });

  it("goes on after the app was closed and opens its exercise first; the mark passed meanwhile is only shown", async () => {
    const w = started([45]);
    const bench = getWorkout(w.db, w.workout.id)!.items.find((i) => i.exerciseId === "bench")!;
    for (let i = 0; i < 3; i++) addSet(w.ctx, w.plank().id, { weight: 0, repetitions: 0, durationSeconds: 30 });
    device.set(SET_COUNT_STORAGE_KEY, JSON.stringify({ workoutId: w.workout.id, exerciseId: "plank", startedAt: Date.now() - 90_000, goal: 45, weight: 0 }));
    await act(async () => restoreSetCount());
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    expect(bench.sets).toEqual([]);
    expect([time(), screen.getByTestId("timed-over").props.children]).toEqual(["1:30", "+0:45"]);
    expect(mockSignal).not.toHaveBeenCalled();
  });

  it("'Start' ends the rest, not 'Licz czas'; a saved set starts it", async () => {
    const w = started();
    device.set("gymgate-rest-timer", "1");
    const Rest = () => <Text testID="rest">{useRestTimer() ? "on" : "off"}</Text>;
    const resting = () => screen.getByTestId("rest").props.children;
    await renderThemed(<><WorkoutScreen id={w.workout.id} /><Rest /></>);
    await act(async () => startRest(w.workout.id));
    expect(resting()).toBe("on");
    await press("timed-count-open");
    expect(resting()).toBe("on");
    await press("timed-start");
    expect(resting()).toBe("off");
    await later(3000);
    await press("timed-stop");
    expect(resting()).toBe("on");
  });

  it("a typed time: digits fill from the right, a bad one is explained; the saved set is edited as a time", async () => {
    const w = started();
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    await press("add-set-1");
    await press("draft-confirm");
    expect(screen.getByText("Wpisz czas od 1 sekundy do 60 minut")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("draft-reps"), "130");
    expect(screen.getByTestId("draft-reps").props.value).toBe("1:30");
    await press("draft-reps-step-plus");
    await press("draft-confirm");
    expect(w.sets()).toEqual([[0, 0, 95]]);
    await press("set-edit-1");
    expect(screen.getByTestId("set-1-row", { includeHiddenElements: true })).toHaveTextContent("Seria 11:35"); // no "0 kg"
    await fireEvent.changeText(screen.getByTestId("set-1-reps"), "50");
    await press("set-1-confirm");
    expect(w.sets()).toEqual([[0, 0, 50]]);
  });

  it("the menu switches the measure; a timed set does not become 0 repetitions to repeat", async () => {
    const w = started();
    addSet(w.ctx, w.plank().id, { weight: 0, repetitions: 0, durationSeconds: 45 });
    await renderThemed(<WorkoutScreen id={w.workout.id} />);
    await press("item-more-1");
    await press("item-rare-1");
    await fireEvent.press(screen.getByText("Zapisuj powtórzenia, nie czas"));
    expect(screen.queryByTestId("timed-set")).toBeNull();
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    expect(screen.getByText("Wpisz wynik")).toBeOnTheScreen();
    expect(w.sets()).toEqual([[0, 0, 45]]);
  });

  it("ends with its exercise", async () => {
    const w = started();
    await renderThemed(<><WorkoutScreen id={w.workout.id} /><Ends /></>);
    await startCounting();
    expect(JSON.parse(device.get(SET_COUNT_STORAGE_KEY)!)).toMatchObject({ exerciseId: "plank", goal: 30 });
    await act(async () => {
      deleteItem(w.ctx, w.plank().id);
      mockListeners.forEach((l) => l());
    });
    expect(device.get(SET_COUNT_STORAGE_KEY)).toBe("");
  });

  it("the lock screen offers no set of repetitions for it", () => {
    const w = started([45]);
    const plank = { ...w.workout, items: [w.plank()] };
    expect(proposedSet(plank, () => undefined, () => undefined)).toBeNull();
  });
});
