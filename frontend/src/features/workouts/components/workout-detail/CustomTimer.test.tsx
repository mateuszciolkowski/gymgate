// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Workout } from "@/types";
import { ActiveWorkoutBar } from "./ActiveWorkoutBar";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { followWorkout, startCustomTimer, stopCustomTimer } from "./customTimerStore";
import { dismissRest, startRest } from "./restTimerStore";
import { useTimerOfWorkout } from "./useTimerOfWorkout";

const sound = vi.hoisted(() => ({ play: vi.fn(), prime: vi.fn() }));
vi.mock("@/utils/restSound", async (original) => ({ ...(await original<object>()), playRestSound: sound.play, primeRestSound: sound.prime }));

const workout = { id: "w1", status: "DRAFT", workoutName: "Trening", items: [] } as unknown as Workout;
const vibrate = vi.fn();
const later = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const visibility = (state: string) => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
};

function Screen({ known = workout }: { known?: Workout | undefined }) {
  useTimerOfWorkout(false, (id) => (id === "w1" || id === known?.id ? known : undefined));
  return null;
}
const renderBars = () =>
  render(
    <>
      <ActiveWorkoutBar workout={workout} elapsed={754} progress={{ done: 0, total: 3 }} onBack={vi.fn()} onOpenNotes={vi.fn()} onOpenDetails={vi.fn()} onDelete={vi.fn()} />
      <WorkoutActionBar isCompleted={false} isEditMode={false} workoutId="w1" onAddExercise={vi.fn()} onComplete={vi.fn()} />
    </>,
  );
const openSheet = () => {
  fireEvent.click(screen.getByRole("button", { name: "Czas treningu 12:34, ustaw timer" }));
  return within(screen.getByRole("dialog"));
};
const chip = () => screen.queryByTestId("custom-timer")?.textContent;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
  localStorage.setItem("gymgate-rest-vibration", "1");
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
});
afterEach(() => {
  act(() => {
    stopCustomTimer();
    dismissRest();
  });
  cleanup();
  visibility("visible");
  localStorage.clear();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("timer in a workout (#607)", () => {
  it("the workout's time opens it, a tap on 2 min starts it at once, with the rest timer off", () => {
    renderBars();
    expect(chip()).toBeUndefined();
    const sheet = openSheet();
    expect(sheet.getAllByRole("button", { name: /^\d+ min$/ }).map((b) => b.textContent)).toEqual(["1 min", "2 min", "3 min", "4 min"]);
    fireEvent.click(sheet.getByRole("button", { name: "2 min" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(chip()).toBe("Timer2:00✕");
    expect(sound.prime).toHaveBeenCalled();
    later(30_000);
    expect(chip()).toBe("Timer1:30✕");
    later(90_000);
    expect(chip()).toBe("Koniec czasu✕");
    expect([sound.play.mock.calls.length, vibrate.mock.calls.length]).toEqual([1, 1]);
    later(11_000);
    expect(chip()).toBeUndefined();
  });

  it("takes an own time and says what is wrong with a bad one", async () => {
    renderBars();
    const sheet = openSheet();
    fireEvent.click(sheet.getByRole("button", { name: "Własny czas" }));
    fireEvent.click(sheet.getByRole("button", { name: "Włącz timer" }));
    expect(sheet.getByRole("alert").textContent).toBe("Wpisz czas od 1 sekundy do 60 minut");
    fireEvent.change(sheet.getByLabelText("Minuty"), { target: { value: "4" } });
    fireEvent.change(sheet.getByLabelText("Sekundy"), { target: { value: "32" } });
    fireEvent.click(sheet.getByRole("button", { name: "Włącz timer" }));
    await act(async () => {}); // the bar comes back once no field has the focus
    expect(chip()).toBe("Timer4:32✕");
  });

  it("opened while it runs, shows what is left, starts anew or stops it", () => {
    renderBars();
    act(() => startCustomTimer("w1", 240));
    later(60_000);
    let sheet = openSheet();
    expect(sheet.getByText("3:00")).toBeTruthy();
    fireEvent.click(sheet.getByRole("button", { name: "1 min" }));
    expect(chip()).toBe("Timer1:00✕");
    sheet = openSheet();
    fireEvent.click(sheet.getByRole("button", { name: "Zatrzymaj" }));
    expect(chip()).toBeUndefined();
    later(300_000);
    expect(sound.play).not.toHaveBeenCalled();
  });

  it("runs beside the rest and does not touch it", () => {
    localStorage.setItem("gymgate-rest-timer", "1");
    renderBars();
    act(() => {
      startCustomTimer("w1", 60);
      startRest("w1");
    });
    expect(screen.getByTestId("rest-timer").textContent).toContain("1:30");
    fireEvent.click(screen.getByRole("button", { name: "Zatrzymaj timer" }));
    expect(chip()).toBeUndefined();
    expect(screen.getByTestId("rest-timer")).toBeTruthy();
  });

  it("signals on another screen too, and is silent with the sound switched off", () => {
    localStorage.setItem("gymgate-rest-sound", "0");
    startCustomTimer("w1", 60);
    later(60_000);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.play).not.toHaveBeenCalled();
  });

  it("ended while the app was away: silent, but shown until it was seen", () => {
    renderBars();
    act(() => startCustomTimer("w1", 60));
    visibility("hidden");
    vi.setSystemTime(Date.now() + 600_000); // the phone was locked: no timer ran
    later(60_000);
    expect(chip()).toBe("Koniec czasu✕");
    expect(sound.play).not.toHaveBeenCalled();
    visibility("visible");
    later(9_000);
    expect(chip()).toBe("Koniec czasu✕");
    later(1_500);
    expect(chip()).toBeUndefined();
  });

  it("comes back after a reload", async () => {
    startCustomTimer("w1", 60);
    vi.resetModules();
    const fresh = await import("./customTimerStore");
    fresh.restoreCustomTimer();
    later(60_000);
    expect(vibrate).toHaveBeenCalledTimes(2); // the first copy of the module rings too
    fresh.stopCustomTimer();
  });

  it("follows a workout started offline to its server id and ends with it", () => {
    renderBars();
    const view = render(<Screen />);
    act(() => startCustomTimer("w1", 60));
    view.rerender(<Screen known={{ ...workout, id: "server" }} />);
    expect(JSON.parse(localStorage.getItem("gymgate-workout-timer")!).workoutId).toBe("server");
    act(() => followWorkout("w1"));
    view.rerender(<Screen known={{ ...workout, status: "COMPLETED" }} />);
    expect(chip()).toBeUndefined();
    later(60_000);
    expect(sound.play).not.toHaveBeenCalled();
  });
});
