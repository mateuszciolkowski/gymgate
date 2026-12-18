// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { planSwapIds } from "./useWorkoutPlan";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import type { WorkoutItem } from "@/types/workout";

const plan = {
  items: [
    { exerciseId: "bench", alternativeExerciseIds: ["dbpress", "machine"] },
    { exerciseId: "squat", alternativeExerciseIds: [] },
  ],
} as never;

describe("planSwapIds (#295)", () => {
  it("gives the rest of the slot for a plan exercise and for an alternative", () => {
    expect(planSwapIds(plan, "bench")).toEqual(["dbpress", "machine"]);
    expect(planSwapIds(plan, "machine")).toEqual(["bench", "dbpress"]);
  });

  it("is empty without alternatives, outside the plan, or without a plan", () => {
    expect(planSwapIds(plan, "squat")).toEqual([]);
    expect(planSwapIds(plan, "curl")).toEqual([]);
    expect(planSwapIds(undefined, "bench")).toEqual([]);
  });
});

const item: WorkoutItem = {
  id: "item-1",
  workoutId: "w1",
  exerciseId: "bench",
  orderInWorkout: 0,
  createdAt: "",
  updatedAt: "",
  exercise: { id: "bench", name: "Wyciskanie", muscleGroups: [] },
  sets: [],
};
const options = [{ id: "dbpress", name: "Wyciskanie hantli" }];
const noop = () => {};

function renderCard(props: Partial<Parameters<typeof WorkoutItemCard>[0]> = {}) {
  const onToggleExpand = vi.fn();
  const onSwap = vi.fn();
  render(
    <WorkoutItemCard
      item={item}
      exerciseNumber={1}
      isCompleted={false}
      isExpanded={false}
      swapOptions={options}
      onSwap={onSwap}
      onToggleExpand={onToggleExpand}
      onUpdateSet={noop}
      onDeleteSet={noop}
      onAddSet={noop}
      onDeleteExercise={noop}
      onUpdateExerciseNotes={async () => {}}
      {...props}
    />,
  );
  return { onToggleExpand, onSwap };
}

describe("WorkoutItemCard 'Zamień' (#295)", () => {
  afterEach(cleanup);

  it("swaps to the chosen exercise without toggling the card", () => {
    const { onToggleExpand, onSwap } = renderCard();
    fireEvent.click(screen.getByTestId("workout-item-more-item-1"));
    fireEvent.click(screen.getByText("Zamień na alternatywę"));
    expect(screen.getByText("Zamień ćwiczenie")).toBeTruthy();
    fireEvent.click(screen.getByText("Wyciskanie hantli"));
    expect(onSwap).toHaveBeenCalledExactlyOnceWith("item-1", "dbpress");
    expect(onToggleExpand).not.toHaveBeenCalled();
  });

  it("is hidden for a completed workout, an item with sets, or no options", () => {
    renderCard({ isCompleted: true });
    expect(screen.queryByLabelText("Więcej akcji")).toBeNull(); // no edit, no swap: no "⋯" at all
    expect(screen.queryByText("Zamień na alternatywę")).toBeNull();
    cleanup();
    renderCard({ item: { ...item, sets: [{ id: "s1", itemId: "item-1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" }] } });
    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    expect(screen.queryByText("Zamień na alternatywę")).toBeNull();
    cleanup();
    renderCard({ swapOptions: undefined });
    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    expect(screen.queryByText("Zamień na alternatywę")).toBeNull();
  });
});

describe("handleSwapExercise (#295)", () => {
  it("deletes the item and adds the chosen exercise", async () => {
    const deleteExercise = vi.fn(() => Promise.resolve());
    const addExercise = vi.fn(() => Promise.resolve());
    const { result } = renderHook(() =>
      useWorkoutSetHandlers({
        workoutRef: { current: null },
        workoutId: "w1",
        onBack: noop,
        addSet: vi.fn(),
        updateSet: vi.fn(),
        deleteSet: vi.fn(),
        deleteExercise,
        addExercise,
      }),
    );
    await act(() => result.current.handleSwapExercise("item-1", "dbpress"));
    expect(deleteExercise).toHaveBeenCalledExactlyOnceWith("item-1");
    expect(addExercise).toHaveBeenCalledExactlyOnceWith({ exerciseId: "dbpress" });
  });
});

describe("WorkoutItemHeader '⋯' sheet (#304)", () => {
  afterEach(cleanup);

  it("keeps swap and delete off the header and runs both from the sheet without toggling the card", () => {
    const onDeleteExercise = vi.fn();
    const { onToggleExpand, onSwap } = renderCard({ onDeleteExercise });
    expect(screen.queryByText("Zamień")).toBeNull();
    expect(screen.queryByTitle("Usuń ćwiczenie")).toBeNull();

    fireEvent.click(screen.getByTestId("workout-item-more-item-1"));
    expect(screen.getByRole("dialog", { name: "Wyciskanie" })).toBeTruthy();
    fireEvent.click(screen.getByTestId("workout-item-delete-item-1"));
    expect(onDeleteExercise).toHaveBeenCalledExactlyOnceWith("item-1");
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    fireEvent.click(screen.getByTestId("workout-item-swap-item-1"));
    fireEvent.click(screen.getByText("Wyciskanie hantli"));
    expect(onSwap).toHaveBeenCalledExactlyOnceWith("item-1", "dbpress");

    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    fireEvent.click(screen.getByText("Anuluj"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onToggleExpand).not.toHaveBeenCalled();
  });
});
