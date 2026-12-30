// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutItem, WorkoutSet } from "@/types";
import { RESERVE_STORAGE_KEY } from "@/utils/timedSets";
import { SetRowReadOnly } from "./SetRowEditable";
import { WorkoutItemCard } from "./WorkoutItemCard";

const set = (n: number, weight: string, repsInReserve: number | null = null) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 5, repsInReserve, createdAt: "", updatedAt: "" }) as WorkoutSet;
const onAddSet = vi.fn();
const onUpdateSet = vi.fn();
const onPlannedSetsDone = vi.fn();
const card = (sets: WorkoutSet[]) => {
  const item = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "e1", name: "Wyciskanie hantli", muscleGroups: ["CHEST"], equipment: "FREE_WEIGHT" }, sets } as unknown as WorkoutItem;
  return <WorkoutItemCard item={item} exerciseNumber={1} isCompleted={false} isExpanded onToggleExpand={vi.fn()} onUpdateSet={onUpdateSet} onDeleteSet={vi.fn()} onAddSet={onAddSet} onDeleteExercise={vi.fn()} onUpdateExerciseNotes={vi.fn()} onPlannedSetsDone={onPlannedSetsDone} />;
};

describe("repetitions in reserve (#590, ADR 158)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("without the option a set is saved and shown as before", () => {
    render(card([set(1, "40"), set(2, "40")]));
    expect(screen.queryByTestId("set-reserve")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-last"));
    expect(onAddSet.mock.calls[0]![1]).not.toHaveProperty("repsInReserve");
  });

  it("with the option a set is saved with 2, and the last planned one opens the next exercise at once", () => {
    localStorage.setItem(RESERVE_STORAGE_KEY, "1");
    render(card([set(1, "40", 2), set(2, "40", 2)]));
    expect(screen.queryByTestId("reserve-box")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-last"));
    expect(onAddSet.mock.calls[0]![1]).toMatchObject({ repsInReserve: 2 });
    expect(onPlannedSetsDone).toHaveBeenCalledOnce();
  });

  it("a tap on the reserve changes only that, and the same answer writes nothing", () => {
    localStorage.setItem(RESERVE_STORAGE_KEY, "1");
    render(card([set(1, "40", 2)]));
    const chip = screen.getByRole("button", { name: "Seria 1, zapas 2, zmień" });
    fireEvent.click(chip);
    expect(screen.getByTestId("reserve-2").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("reserve-2"));
    expect(onUpdateSet).not.toHaveBeenCalled();
    fireEvent.click(chip);
    fireEvent.click(screen.getByTestId("reserve-4"));
    expect(onUpdateSet).toHaveBeenCalledExactlyOnceWith("s1", { repsInReserve: 4 });
    expect(screen.queryByTestId("reserve-box")).toBeNull();
  });

  it("with the option off a stored reserve is not shown; with it on a set without one says so", () => {
    const { unmount } = render(card([set(1, "40", 0)]));
    expect(screen.queryByTestId("set-reserve")).toBeNull();
    expect(screen.queryByText(/zapas/)).toBeNull();
    unmount();
    localStorage.setItem(RESERVE_STORAGE_KEY, "1");
    render(card([set(1, "40")]));
    expect(screen.getByRole("button", { name: "Seria 1, zapas nieznany, zmień" })).toBeTruthy();
  });

  it("a finished workout shows it only with the option on", () => {
    const row = (on: boolean) => render(<SetRowReadOnly set={set(1, "40", 3)} position={1} canRate={on} />);
    const { unmount } = row(false);
    expect(screen.queryByText(/zapas/)).toBeNull();
    unmount();
    row(true);
    expect(screen.getByText("zapas 3")).toBeTruthy();
  });
});
