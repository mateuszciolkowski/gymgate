// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { WorkoutItem, WorkoutSet } from "@/types";
import { RESERVE_STORAGE_KEY } from "@/utils/timedSets";
import { WorkoutItemCard } from "./WorkoutItemCard";

const set = (n: number, weight: string, repsInReserve: number | null = null) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 5, repsInReserve, createdAt: "", updatedAt: "" }) as WorkoutSet;
const onAddSet = vi.fn();
const onUpdateSet = vi.fn();
const onPlannedSetsDone = vi.fn();
const card = (sets: WorkoutSet[]) => {
  const item = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "e1", name: "Wyciskanie hantli", muscleGroups: ["CHEST"], equipment: "FREE_WEIGHT" }, sets } as unknown as WorkoutItem;
  return <WorkoutItemCard item={item} exerciseNumber={1} isCompleted={false} isExpanded onToggleExpand={vi.fn()} onUpdateSet={onUpdateSet} onDeleteSet={vi.fn()} onAddSet={onAddSet} onDeleteExercise={vi.fn()} onUpdateExerciseNotes={vi.fn()} onPlannedSetsDone={onPlannedSetsDone} />;
};
const panel = () => within(screen.getByTestId("set-panel"));

describe("repetitions in reserve (#590, ADR 157)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("nothing is asked until the option is on", () => {
    render(card([set(1, "40"), set(2, "40")]));
    expect(screen.queryByTestId("reserve-question")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edytuj serię 1: 40 kg × 5" }));
    expect(panel().queryByTestId("reserve-0")).toBeNull();
  });

  it("asks about the newest set only, and the next set can be saved without an answer", () => {
    localStorage.setItem(RESERVE_STORAGE_KEY, "1");
    const { rerender } = render(card([set(1, "40"), set(2, "40")]));
    fireEvent.click(screen.getByTestId("reserve-4"));
    expect(onUpdateSet).toHaveBeenCalledExactlyOnceWith("s2", { repsInReserve: 4 });
    expect(onPlannedSetsDone).not.toHaveBeenCalled();
    rerender(card([set(1, "40"), set(2, "40", 4)]));
    expect(screen.queryByTestId("reserve-question")).toBeNull();
    expect(screen.getByRole("button", { name: "Edytuj serię 2: 40 kg × 5, zapas 4+" })).toBeTruthy();
    fireEvent.click(screen.getByTestId("set-choice-last"));
    // The last planned set waits for the answer before the next exercise opens.
    expect(onAddSet).toHaveBeenCalledOnce();
    expect(onPlannedSetsDone).not.toHaveBeenCalled();
  });

  it("the answer or 'Pomiń' after the last planned set opens the next exercise", () => {
    localStorage.setItem(RESERVE_STORAGE_KEY, "1");
    render(card([set(1, "40"), set(2, "40"), set(3, "40")]));
    fireEvent.click(screen.getByRole("button", { name: "Pomiń" }));
    expect(onUpdateSet).not.toHaveBeenCalled();
    expect(onPlannedSetsDone).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("reserve-question")).toBeNull();
  });

  it("a rated set can be corrected and taken back also with the option off", () => {
    render(card([set(1, "40", 2)]));
    fireEvent.click(screen.getByRole("button", { name: "Edytuj serię 1: 40 kg × 5, zapas 2" }));
    expect(panel().getByTestId("reserve-2").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(panel().getByTestId("reserve-2"));
    fireEvent.click(panel().getByRole("button", { name: "Zapisz serię" }));
    expect(onUpdateSet).toHaveBeenCalledExactlyOnceWith("s1", { repsInReserve: null });
  });
});
