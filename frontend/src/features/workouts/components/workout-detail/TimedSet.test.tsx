// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type { Workout, WorkoutItem, WorkoutSet } from "@/types";
import { SET_COUNT_STORAGE_KEY } from "@/utils/setCount";
import { dismissRest, startRest, useRestTimer } from "./restTimerStore";
import { endSetCount, restoreSetCount } from "./setCountStore";
import { useTimerOfWorkout } from "./useTimerOfWorkout";
import { WorkoutItemCard } from "./WorkoutItemCard";

const sound = vi.hoisted(() => ({ play: vi.fn(), prime: vi.fn() }));
vi.mock("@/utils/restSound", async (original) => ({ ...(await original<object>()), playRestSound: sound.play, primeRestSound: sound.prime }));

const timedSet = (n: number, durationSeconds: number, weight = "0") => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 0, durationSeconds, createdAt: "", updatedAt: "" }) as WorkoutSet;
const item = (sets: WorkoutSet[] = []) =>
  ({ id: "i1", workoutId: "w1", exerciseId: "plank", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "plank", name: "Plank", muscleGroups: ["ABS"], equipment: "BODYWEIGHT" }, sets }) as WorkoutItem;
const onAddSet = vi.fn();
const onUpdateSet = vi.fn();
const onSetTimed = vi.fn();
const onPlannedSetsDone = vi.fn();
const card = (props: Partial<ComponentProps<typeof WorkoutItemCard>> = {}) => (
  <WorkoutItemCard
    item={item()} exerciseNumber={1} isCompleted={false} isExpanded timed
    onToggleExpand={vi.fn()} onUpdateSet={onUpdateSet} onDeleteSet={vi.fn()} onAddSet={onAddSet} onDeleteExercise={vi.fn()}
    onUpdateExerciseNotes={vi.fn()} onSetTimed={onSetTimed} onPlannedSetsDone={onPlannedSetsDone} {...props}
  />
);
const before = [{ seconds: 45, weight: 0 }, { seconds: 40, weight: 0 }];
const later = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const time = () => screen.getByTestId("timed-count").textContent;
const vibrate = vi.fn();
/** "Licz czas", then "Start" with the target it offers. */
const startCounting = () => {
  fireEvent.click(screen.getByTestId("timed-count-open"));
  fireEvent.click(screen.getByTestId("timed-start"));
};
const target = () => (screen.getByTestId("timed-goal") as HTMLInputElement).value;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
  localStorage.setItem("gymgate-rest-vibration", "1");
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
});
afterEach(() => {
  act(() => {
    endSetCount();
    dismissRest();
  });
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("a set done for time (#591)", () => {
  it("counts up past the last time with one signal at the mark; 'Stop' saves the seconds", () => {
    render(card({ previousTimes: before }));
    expect(screen.getByTestId("timed-last").textContent).toBe("Ostatnio 0:45");
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    startCounting();
    expect(time()).toBe("0:00");
    expect(sound.prime).toHaveBeenCalled();
    later(44_000);
    expect(time()).toBe("0:44");
    expect(screen.queryByTestId("timed-over")).toBeNull();
    expect(vibrate).not.toHaveBeenCalled();
    later(11_000);
    expect([time(), screen.getByTestId("timed-over").textContent]).toEqual(["0:55", "+0:10"]);
    expect([vibrate.mock.calls.length, sound.play.mock.calls.length]).toEqual([1, 1]);
    fireEvent.click(screen.getByTestId("timed-stop"));
    expect(onAddSet).toHaveBeenCalledExactlyOnceWith("i1", { weight: 0, repetitions: 0, durationSeconds: 55, setNumber: 1 });
    expect(screen.queryByTestId("timed-count")).toBeNull();
  });

  it("'Licz czas' only opens the target, 0:30 the first time; nothing counts and the rest goes on until 'Start'", () => {
    localStorage.setItem("gymgate-rest-timer", "1");
    const Rest = () => <p data-testid="rest">{useRestTimer() ? "on" : "off"}</p>;
    render(<>{card()}<Rest /></>);
    act(() => startRest("w1"));
    fireEvent.click(screen.getByTestId("timed-count-open"));
    later(5000);
    expect(target()).toBe("0:30");
    expect(screen.queryByTestId("timed-count")).toBeNull();
    expect(localStorage.getItem(SET_COUNT_STORAGE_KEY) || "").toBe("");
    expect(screen.getByTestId("rest").textContent).toBe("on");
    fireEvent.click(screen.getByTestId("timed-start"));
    expect(time()).toBe("0:00");
    expect(screen.getByTestId("timed-bar").textContent).toBe("cel 0:30");
    expect(screen.getByTestId("rest").textContent).toBe("off");
    fireEvent.click(screen.getByTestId("timed-cancel"));
    expect(screen.getByTestId("timed-count-open")).toBeTruthy();
    expect(onAddSet).not.toHaveBeenCalled();
  });

  it("the target is stepped, held or typed, from 0:05 to 60:00; 'Stop' saves the time held, not the target", () => {
    render(card({ previousTimes: before }));
    fireEvent.click(screen.getByTestId("timed-count-open"));
    expect(target()).toBe("0:45");
    fireEvent.click(screen.getByLabelText("Zwiększ cel o 5 s"));
    expect(target()).toBe("0:50");
    fireEvent.pointerDown(screen.getByLabelText("Zmniejsz cel o 5 s"));
    later(3000);
    fireEvent.pointerUp(screen.getByLabelText("Zmniejsz cel o 5 s"));
    expect(target()).toBe("0:05");
    fireEvent.change(screen.getByTestId("timed-goal"), { target: { value: "4" } });
    fireEvent.click(screen.getByTestId("timed-start"));
    expect(screen.getByRole("alert").textContent).toBe("Wpisz czas od 5 sekund do 60 minut");
    expect(screen.queryByTestId("timed-count")).toBeNull();
    fireEvent.change(screen.getByTestId("timed-goal"), { target: { value: "130" } });
    expect(target()).toBe("1:30");
    fireEvent.click(screen.getByTestId("timed-start"));
    expect(screen.getByTestId("timed-bar").textContent).toBe("cel 1:30");
    later(20_000);
    fireEvent.click(screen.getByTestId("timed-stop"));
    expect(onAddSet).toHaveBeenCalledExactlyOnceWith("i1", { weight: 0, repetitions: 0, durationSeconds: 20, setNumber: 1 });
  });

  it("a target not started yet survives a reload; 'Anuluj' forgets it", () => {
    const first = render(card({ previousTimes: before }));
    fireEvent.click(screen.getByTestId("timed-count-open"));
    fireEvent.click(screen.getByLabelText("Zwiększ cel o 5 s"));
    first.unmount();
    const again = render(card({ previousTimes: before }));
    expect(target()).toBe("0:50");
    fireEvent.click(screen.getByTestId("timed-goal-cancel"));
    expect(screen.getByTestId("timed-count-open")).toBeTruthy();
    again.unmount();
    render(card({ previousTimes: before }));
    expect(screen.queryByTestId("timed-goal")).toBeNull();
  });

  it("goes on after leaving the screen and after a reload, and silently when the mark passed meanwhile", async () => {
    const { unmount } = render(card({ previousTimes: before }));
    fireEvent.click(screen.getByTestId("timed-count-open"));
    fireEvent.click(screen.getByLabelText("Zwiększ cel o 5 s"));
    fireEvent.click(screen.getByTestId("timed-start"));
    unmount();
    later(10_000);
    const again = render(card({ previousTimes: before }));
    expect(time()).toBe("0:10");
    again.unmount();
    // A reload: nothing in memory, only what the device keeps.
    const kept = localStorage.getItem(SET_COUNT_STORAGE_KEY)!;
    act(endSetCount);
    localStorage.setItem(SET_COUNT_STORAGE_KEY, kept);
    vi.setSystemTime(new Date("2026-01-01T10:01:30Z"));
    act(restoreSetCount);
    render(card({ previousTimes: before }));
    expect([time(), screen.getByTestId("timed-over").textContent]).toEqual(["1:30", "+0:40"]);
    expect(screen.getByTestId("timed-bar").textContent).toBe("cel 0:50");
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("a typed time: digits fill from the right, a bad one is explained, the weight may stay empty", () => {
    render(card({ item: { ...item(), exercise: { ...item().exercise, equipment: "FREE_WEIGHT" } } }));
    fireEvent.click(screen.getByTestId("set-choice-own"));
    const field = screen.getByLabelText("Czas (min:s)") as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(screen.getByRole("alert").textContent).toBe("Wpisz czas od 1 sekundy do 60 minut");
    fireEvent.change(field, { target: { value: "130" } });
    expect(field.value).toBe("1:30");
    fireEvent.click(screen.getByLabelText("Zwiększ czas o 5 s"));
    expect(field.value).toBe("1:35");
    fireEvent.change(screen.getByLabelText("Ciężar (kg)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onAddSet).toHaveBeenCalledWith("i1", { weight: 0, repetitions: 0, durationSeconds: 95, setNumber: 1 });
  });

  it("keeps the last weight, ends the planned sets, then offers one more", () => {
    const { rerender } = render(card({ item: item([timedSet(1, 40, "30"), timedSet(2, 40, "32")]), previousTimes: before }));
    expect(screen.getByTestId("timed-count-open").textContent).toBe("Licz czas · 32 kg");
    startCounting();
    later(30_000);
    fireEvent.click(screen.getByTestId("timed-stop"));
    expect(onAddSet).toHaveBeenCalledWith("i1", { weight: 32, repetitions: 0, durationSeconds: 30, setNumber: 3 });
    expect(onPlannedSetsDone).toHaveBeenCalledWith("i1");
    rerender(card({ item: item([timedSet(1, 40), timedSet(2, 40), timedSet(3, 30)]) }));
    expect(screen.queryByTestId("timed-count-open")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "+ Dodaj serię" }));
    expect(screen.getByRole("heading", { name: "Seria 4" })).toBeTruthy();
  });

  it("a saved timed set is edited as a time, also when the exercise counts repetitions now", () => {
    render(card({ item: item([timedSet(1, 45)]), timed: false }));
    fireEvent.click(screen.getByLabelText("Edytuj serię 1: 0:45"));
    expect(screen.getByTestId("set-in-editor").firstChild?.nextSibling?.textContent).toBe("0:45"); // no "0 kg"
    fireEvent.change(screen.getByLabelText("Czas (min:s)"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onUpdateSet).toHaveBeenCalledWith("s1", { durationSeconds: 50 });
  });

  it("after a timed set an exercise counted in repetitions does not offer 0 repetitions", () => {
    render(card({ item: item([timedSet(1, 45)]), timed: false }));
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    expect(screen.getByRole("button", { name: "Wpisz wynik" })).toBeTruthy();
  });

  it("the menu switches the measure and shows the times", () => {
    render(card({ previousTimes: before, bestTime: { seconds: 75, weight: 0 } }));
    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    expect(screen.getByTestId("workout-item-info-i1").textContent).toBe("Ostatnio: 0:45, 0:40Rekord: 1:15");
    fireEvent.click(screen.getByRole("button", { name: "Zapisuj powtórzenia, nie czas" }));
    expect(onSetTimed).toHaveBeenCalledWith("plank", false);
  });

  it("ends with its workout or exercise, and follows a workout that got its server id", () => {
    const at = (w: object | undefined) => () => {
      useTimerOfWorkout(false, () => w as Workout | undefined);
      return null;
    };
    const Draft = at({ id: "w1", status: "DRAFT", items: [item()] });
    const Synced = at({ id: "w9", status: "DRAFT", items: [item()] });
    const Gone = at({ id: "w9", status: "DRAFT", items: [] });
    render(card());
    startCounting();
    const { rerender } = render(<Draft />);
    const kept = () => JSON.parse(localStorage.getItem(SET_COUNT_STORAGE_KEY) || "null")?.workoutId ?? null;
    expect(kept()).toBe("w1");
    rerender(<Synced />);
    expect(kept()).toBe("w9");
    rerender(<Gone />);
    expect(kept()).toBeNull();
  });
});
