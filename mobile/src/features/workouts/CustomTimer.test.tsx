import { act, fireEvent, screen } from "@testing-library/react-native";
import { AppState, Vibration } from "react-native";
import type { Workout } from "@/domain/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { ActiveWorkoutBar } from "./ActiveWorkoutBar";
import { restoreCustomTimer, startCustomTimer, stopCustomTimer, useTimerOfWorkout } from "./customTimerStore";
import { dismissRest, startRest } from "./restTimerStore";
import { WorkoutActionBar } from "./WorkoutActionBar";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));
jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: (select: (s: { isVisible: boolean }) => unknown) => select({ isVisible: false }),
}));
jest.mock("./queries", () => ({ useWorkoutElapsed: () => 754 }));
let mockOver = false;
jest.mock("@/providers", () => ({ useDbQuery: () => mockOver }));
jest.mock("@/db/repositories", () => ({ getWorkout: jest.fn() }));

const workout = { id: "w1", status: "DRAFT", workoutName: "Trening", items: [] } as unknown as Workout;
const later = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const time = () => screen.getByTestId("custom-timer-time").props.children;

function Ends() {
  useTimerOfWorkout();
  return null;
}
const bars = (
  <>
    <ActiveWorkoutBar workout={workout} progress={{ done: 0, total: 3 }} onBack={jest.fn()} onOpenNotes={jest.fn()} onOpenDetails={jest.fn()} onDelete={jest.fn()} />
    <WorkoutActionBar isCompleted={false} editMode={false} workoutId="w1" onAddExercise={jest.fn()} onFinish={jest.fn()} />
  </>
);

describe("timer in a workout (#607)", () => {
  let data: Map<string, string>;
  let vibrate: jest.SpyInstance;
  beforeEach(() => {
    // With React's microtasks faked too, jest loops for ever once a timer unmounts something that has one.
    jest.useFakeTimers({ doNotFake: ["queueMicrotask", "setImmediate"] });
    jest.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    mockOver = false;
    data = new Map([["gymgate-rest-vibration", "1"]]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await act(async () => {
      stopCustomTimer();
      dismissRest();
    });
    setProgressionStore(null);
    vibrate.mockRestore();
    jest.useRealTimers();
  });

  it("the workout's time opens it, a tap on 2 min starts it at once, with the rest timer off", async () => {
    await renderThemed(bars);
    expect(screen.getByLabelText("Czas treningu 12:34, ustaw timer")).toBeOnTheScreen();
    await press("workout-timer-button");
    expect(screen.queryByTestId("timer-5")).toBeNull();
    await press("timer-2");
    expect(time()).toBe("2:00");
    await later(30_000);
    expect(time()).toBe("1:30");
    await later(90_000);
    expect(screen.getByText("Koniec czasu")).toBeOnTheScreen();
    expect(vibrate).toHaveBeenCalledTimes(1);
    await later(11_000);
    expect(screen.queryByTestId("custom-timer")).toBeNull();
  });

  it("takes an own time and says what is wrong with a bad one", async () => {
    await renderThemed(bars);
    await press("workout-timer-button");
    await press("timer-own");
    await press("timer-start");
    expect(screen.getByText("Wpisz czas od 1 sekundy do 60 minut")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("timer-minutes"), "4");
    await fireEvent.changeText(screen.getByTestId("timer-seconds"), "32");
    await press("timer-start");
    expect(time()).toBe("4:32");
  });

  it("opened while it runs, shows what is left, starts anew or stops it", async () => {
    await renderThemed(bars);
    await act(async () => startCustomTimer("w1", 240));
    await later(60_000);
    await press("workout-timer-button");
    expect(screen.getByTestId("timer-left")).toHaveTextContent("3:00");
    await press("timer-1");
    expect(time()).toBe("1:00");
    await press("workout-timer-button");
    await press("timer-stop");
    expect(screen.queryByTestId("custom-timer")).toBeNull();
    await later(300_000);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("runs beside the rest and does not touch it", async () => {
    data.set("gymgate-rest-timer", "1");
    await renderThemed(bars);
    await act(async () => {
      startCustomTimer("w1", 60);
      startRest("w1");
    });
    expect(screen.getByTestId("rest-timer-time").props.children).toBe("1:30");
    await press("custom-timer-dismiss");
    expect(screen.queryByTestId("custom-timer")).toBeNull();
    expect(screen.getByTestId("rest-timer")).toBeOnTheScreen();
  });

  it("ended while the app was away: silent, but shown until it was seen", async () => {
    const listeners: (() => void)[] = [];
    const appState = AppState as unknown as { currentState: string; addEventListener: unknown };
    const before = { ...appState };
    appState.addEventListener = (_event: string, l: () => void) => {
      listeners.push(l);
      return { remove: () => undefined };
    };
    const go = (state: string) => act(async () => {
      appState.currentState = state;
      listeners.forEach((l) => l());
    });
    await renderThemed(bars);
    await act(async () => startCustomTimer("w1", 60));
    await go("background");
    jest.setSystemTime(Date.now() + 600_000);
    await later(60_000);
    expect(screen.getByText("Koniec czasu")).toBeOnTheScreen();
    expect(vibrate).not.toHaveBeenCalled();
    await go("active");
    await later(9_000);
    expect(screen.getByText("Koniec czasu")).toBeOnTheScreen();
    await later(1_500);
    expect(screen.queryByTestId("custom-timer")).toBeNull();
    Object.assign(appState, before);
  });

  it("comes back after the app was closed", async () => {
    data.set("gymgate-workout-timer", JSON.stringify({ workoutId: "w1", endAt: Date.now() + 60_000 }));
    await renderThemed(bars);
    await act(async () => restoreCustomTimer());
    expect(time()).toBe("1:00");
    await later(60_000);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("ends with the workout", async () => {
    await renderThemed(<><Ends />{bars}</>);
    await act(async () => startCustomTimer("w1", 60));
    expect(time()).toBe("1:00");
    mockOver = true;
    await act(async () => startCustomTimer("w1", 60));
    expect(screen.queryByTestId("custom-timer")).toBeNull();
    expect(data.get("gymgate-workout-timer")).toBe("");
  });
});
