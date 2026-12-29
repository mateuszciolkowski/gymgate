import { act, fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet, Vibration } from "react-native";
import { renderThemed } from "@/ui/testUtils";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { RestTimerChip } from "./RestTimerChip";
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

const time = () => screen.getByTestId("rest-timer-time").props.children;

describe("rest timer (#339)", () => {
  let data: Map<string, string>;
  let vibrate: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    data = new Map([["gymgate-rest-timer", "1"], ["gymgate-rest-vibration", "1"]]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await act(async () => { dismissRest(); });
    setProgressionStore(null);
    vibrate.mockRestore();
    jest.useRealTimers();
  });

  it("starts with the default 90 s, counts down from the end time and vibrates at 0", async () => {
    await renderThemed(<RestTimerChip workoutId="w1" />);
    expect(screen.queryByTestId("rest-timer")).toBeNull();
    await act(async () => { startRest("w1"); });
    expect(time()).toBe("1:30");
    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(time()).toBe("1:00");
    expect(vibrate).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(screen.getByText("Koniec przerwy")).toBeOnTheScreen();
    expect(vibrate).toHaveBeenCalledTimes(1);
    await act(async () => { jest.advanceTimersByTime(11_000); });
    expect(screen.queryByTestId("rest-timer")).toBeNull();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("the line of the time left starts full, also long after the workout was opened", async () => {
    await renderThemed(<RestTimerChip workoutId="w1" />);
    await act(async () => { jest.advanceTimersByTime(600_000); });
    await act(async () => { startRest("w1"); });
    const line = () => (StyleSheet.flatten(screen.getByTestId("time-left", { includeHiddenElements: true }).props.style).transform as unknown as { scaleX: number }[])[0]!.scaleX;
    expect(line()).toBe(1);
    await act(async () => { jest.advanceTimersByTime(45_000); });
    expect(line()).toBeCloseTo(0.5, 1);
  });

  it("does nothing by default (the setting is off until switched on)", async () => {
    data.clear();
    await renderThemed(<RestTimerChip workoutId="w1" />);
    await act(async () => { startRest("w1"); });
    expect(screen.queryByTestId("rest-timer")).toBeNull();
  });

  it("uses the time chosen in the settings and does nothing when switched off", async () => {
    data.set("gymgate-rest-seconds", "120");
    await renderThemed(<RestTimerChip workoutId="w1" />);
    await act(async () => { startRest("w1"); });
    expect(time()).toBe("2:00");
    await act(async () => { dismissRest(); });
    data.set("gymgate-rest-timer", "0");
    await act(async () => { startRest("w1"); });
    expect(screen.queryByTestId("rest-timer")).toBeNull();
  });

  it("restarts on the next set, adjusts by 15 s and can be dismissed", async () => {
    await renderThemed(<RestTimerChip workoutId="w1" />);
    await act(async () => { startRest("w1"); });
    await act(async () => { jest.advanceTimersByTime(40_000); });
    await fireEvent.press(screen.getByTestId("rest-timer-plus"));
    expect(time()).toBe("1:05");
    await fireEvent.press(screen.getByTestId("rest-timer-minus"));
    expect(time()).toBe("0:50");
    await act(async () => { startRest("w1"); });
    expect(time()).toBe("1:30");
    await fireEvent.press(screen.getByTestId("rest-timer-dismiss"));
    expect(screen.queryByTestId("rest-timer")).toBeNull();
  });

  it("counts from the end time after the app was in the background, and stays silent when long overdue", async () => {
    await renderThemed(<RestTimerChip workoutId="w1" />);
    await act(async () => { startRest("w1"); });
    jest.setSystemTime(Date.now() + 50_000);
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(time()).toBe("0:40");
    jest.setSystemTime(Date.now() + 600_000);
    await act(async () => { jest.advanceTimersByTime(250); });
    expect(screen.queryByTestId("rest-timer")).toBeNull();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("belongs to one workout and shows in the action bar of an active workout", async () => {
    await renderThemed(<WorkoutActionBar isCompleted={false} editMode={false} workoutId="w1" onAddExercise={jest.fn()} onFinish={jest.fn()} />);
    await act(async () => { startRest("other"); });
    expect(screen.queryByTestId("rest-timer")).toBeNull();
    await act(async () => { startRest("w1"); });
    expect(screen.getByTestId("rest-timer")).toBeOnTheScreen();
    expect(screen.getByTestId("workout-action-bar")).toBeOnTheScreen();
  });
});
