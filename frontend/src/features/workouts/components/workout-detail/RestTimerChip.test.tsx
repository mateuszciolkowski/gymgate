// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { RestTimerChip } from "./RestTimerChip";
import { dismissRest, startRest } from "./restTimerStore";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { parseRestSound, resetRestSoundForTests } from "@/utils/restSound";

const vibrate = vi.fn();
const resume = vi.fn(() => Promise.resolve());
const oscillators: { start: ReturnType<typeof vi.fn>; frequency: { value: number } }[] = [];
class FakeAudioContext {
  state = "suspended";
  currentTime = 0;
  destination = {};
  resume = resume;
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (n: unknown) => n });
  createOscillator = () => {
    const o = { type: "", frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: (n: unknown) => n };
    oscillators.push(o);
    return o;
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
  localStorage.setItem("gymgate-rest-timer", "1");
  localStorage.setItem("gymgate-rest-vibration", "1");
  vi.stubGlobal("AudioContext", FakeAudioContext);
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
});

afterEach(() => {
  act(() => dismissRest());
  cleanup();
  localStorage.clear();
  vibrate.mockReset();
  resume.mockClear();
  oscillators.length = 0;
  resetRestSoundForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const time = () => screen.getByRole("timer").textContent;

describe("rest timer (#339)", () => {
  it("starts with the default 90 s, counts down from the end time and vibrates at 0", () => {
    render(<RestTimerChip workoutId="w1" />);
    expect(screen.queryByRole("timer")).toBeNull();
    act(() => startRest("w1"));
    expect(time()).toContain("1:30");
    act(() => void vi.advanceTimersByTime(30_000));
    expect(time()).toContain("1:00");
    expect(vibrate).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(60_000));
    expect(time()).toContain("Koniec przerwy");
    expect(vibrate).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(11_000));
    expect(screen.queryByRole("timer")).toBeNull();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("does nothing by default (the setting is off until switched on)", () => {
    localStorage.clear();
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("uses the time chosen in the settings and does nothing when switched off", () => {
    localStorage.setItem("gymgate-rest-seconds", "120");
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    expect(time()).toContain("2:00");
    act(() => dismissRest());
    localStorage.setItem("gymgate-rest-timer", "0");
    act(() => startRest("w1"));
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("restarts on the next set, adjusts by 15 s and can be dismissed", () => {
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    act(() => void vi.advanceTimersByTime(40_000));
    fireEvent.click(screen.getByLabelText("Wydłuż przerwę o 15 sekund"));
    expect(time()).toContain("1:05");
    fireEvent.click(screen.getByLabelText("Skróć przerwę o 15 sekund"));
    expect(time()).toContain("0:50");
    act(() => startRest("w1"));
    expect(time()).toContain("1:30");
    fireEvent.click(screen.getByLabelText("Zamknij timer przerwy"));
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("counts from the end time after the tab was in the background, and stays silent when long overdue", () => {
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    // Timers frozen (background tab): only the clock moves.
    vi.setSystemTime(Date.now() + 50_000);
    act(() => void vi.advanceTimersByTime(250));
    expect(time()).toContain("0:40");
    vi.setSystemTime(Date.now() + 600_000);
    act(() => void vi.advanceTimersByTime(250));
    expect(screen.queryByRole("timer")).toBeNull();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("belongs to one workout and shows in the action bar of an active workout", () => {
    render(<WorkoutActionBar isCompleted={false} isEditMode={false} workoutId="w1" onAddExercise={vi.fn()} onComplete={vi.fn()} />);
    act(() => startRest("other"));
    expect(screen.queryByRole("timer")).toBeNull();
    act(() => startRest("w1"));
    expect(screen.getByRole("timer")).toBeTruthy();
    expect(screen.getByTestId("workout-action-bar")).toBeTruthy();
  });

  it("a saved set starts it, a failed save does not", async () => {
    const addSet = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
    const { result } = renderHook(() =>
      useWorkoutSetHandlers({ workoutRef: { current: null }, workoutId: "w1", onBack: vi.fn(), addSet, updateSet: vi.fn(), deleteSet: vi.fn(), deleteExercise: vi.fn(), addExercise: vi.fn() }),
    );
    render(<RestTimerChip workoutId="w1" />);
    await act(() => result.current.handleAddSet("i1", { weight: 50, repetitions: 5 }));
    expect(time()).toContain("1:30");
    act(() => dismissRest());
    await act(() => result.current.handleAddSet("i1", { weight: 50, repetitions: 5 }));
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("beeps twice at the end, primes the audio context on the set, and respects the sound setting", () => {
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    expect(resume).toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(91_000));
    expect(oscillators.map((o) => o.frequency.value)).toEqual([880, 1108.73]);
    oscillators.forEach((o) => expect(o.start).toHaveBeenCalledTimes(1));

    oscillators.length = 0;
    localStorage.setItem("gymgate-rest-sound", "0");
    act(() => startRest("w1"));
    act(() => void vi.advanceTimersByTime(91_000));
    expect(oscillators).toHaveLength(0);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it("stays silent without Web Audio and parses the setting (on unless 0)", () => {
    vi.stubGlobal("AudioContext", undefined);
    resetRestSoundForTests();
    render(<RestTimerChip workoutId="w1" />);
    act(() => startRest("w1"));
    act(() => void vi.advanceTimersByTime(91_000));
    expect(time()).toContain("Koniec przerwy");
    expect([null, "1", "0", "x"].map(parseRestSound)).toEqual([true, true, false, true]);
  });
});
