// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { WorkoutItem, WorkoutSet } from "@/types";
import { WARM_UP_STORAGE_KEY } from "@/utils/timedSets";
import { WorkoutItemCard } from "./WorkoutItemCard";

const set = (n: number, weight: string, warmUp = false) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 5, warmUp, createdAt: "", updatedAt: "" }) as WorkoutSet;
const onAddSet = vi.fn();
const onUpdateSet = vi.fn();
const onPlannedSetsDone = vi.fn();
const card = (sets: WorkoutSet[]) => {
  const item = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "e1", name: "Wyciskanie hantli", muscleGroups: ["CHEST"], equipment: "FREE_WEIGHT" }, sets } as unknown as WorkoutItem;
  return <WorkoutItemCard item={item} exerciseNumber={1} isCompleted={false} isExpanded onToggleExpand={vi.fn()} onUpdateSet={onUpdateSet} onDeleteSet={vi.fn()} onAddSet={onAddSet} onDeleteExercise={vi.fn()} onUpdateExerciseNotes={vi.fn()} onPlannedSetsDone={onPlannedSetsDone} />;
};
const panel = () => within(screen.getByTestId("set-panel"));

describe("warm-up sets (#587, ADR 154)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("no switch until the option is on", () => {
    render(card([set(1, "40")]));
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect(screen.queryByTestId("set-warm-up")).toBeNull();
  });

  it("a set saved as a warm-up does not finish the planned sets", () => {
    localStorage.setItem(WARM_UP_STORAGE_KEY, "1");
    render(card([set(1, "40"), set(2, "40")]));
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect(panel().getByRole("heading").textContent).toBe("Seria 3");
    fireEvent.click(screen.getByTestId("set-warm-up"));
    expect(panel().getByRole("heading").textContent).toBe("Rozgrzewka");
    fireEvent.click(panel().getByRole("button", { name: "Zapisz serię" }));
    expect(onAddSet).toHaveBeenCalledExactlyOnceWith("i1", { weight: 40, repetitions: 5, warmUp: true, setNumber: 3 });
    expect(onPlannedSetsDone).not.toHaveBeenCalled();
  });

  it("is named and takes no number; the mark can be taken away also with the option off", () => {
    render(card([set(1, "20", true), set(2, "40")]));
    expect(screen.getByRole("button", { name: "Edytuj serię 1: 40 kg × 5" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Seria 2 z 3" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edytuj rozgrzewkę: 20 kg × 5" }));
    fireEvent.click(screen.getByTestId("set-warm-up"));
    fireEvent.click(panel().getByRole("button", { name: "Zapisz serię" }));
    expect(onUpdateSet).toHaveBeenCalledExactlyOnceWith("s1", { warmUp: false });
  });
});
