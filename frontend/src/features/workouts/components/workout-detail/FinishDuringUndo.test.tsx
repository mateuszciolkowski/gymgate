// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { UNDO_DELAY_MS, prepareCompletion, useUndoableSetDelete } from "./useUndoableSetDelete";
import type { WorkoutItem } from "@/types/workout";

const item: WorkoutItem = {
  id: "item-1",
  workoutId: "w1",
  exerciseId: "bench",
  orderInWorkout: 0,
  createdAt: "",
  updatedAt: "",
  exercise: { id: "bench", name: "Wyciskanie", muscleGroups: [] },
  sets: [
    { id: "s1", itemId: "item-1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" },
    { id: "s2", itemId: "item-1", setNumber: 2, weight: "62.5", repetitions: 6, createdAt: "", updatedAt: "" },
  ],
};

/** Mirrors WorkoutDetailScreen.handleCompleteWorkout: the completion gate, then the completion write (#188). */
function Finish({ items, log }: { items: WorkoutItem[]; log: string[] }) {
  const { pending, request, flush } = useUndoableSetDelete((_itemId, setId) => void log.push(`delete:${setId}`));
  return (
    <>
      <button onClick={() => request(items[0].id, "s1")}>delete</button>
      <button
        onClick={() => {
          const ready = prepareCompletion(items, pending, flush);
          log.push(ready.ok ? `complete:${ready.items[0].sets.length}` : `blocked:${ready.problem}`);
        }}
      >
        finish
      </button>
    </>
  );
}

describe("finishing during the undo window (#188)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("blocks completion when the only set of an exercise is pending delete, and writes nothing after", () => {
    const log: string[] = [];
    render(<Finish items={[{ ...item, sets: [item.sets[0]] }]} log={log} />);
    fireEvent.click(screen.getByText("delete"));
    fireEvent.click(screen.getByText("finish"));
    expect(log).toHaveLength(1);
    expect(log[0]).toMatch(/^blocked:Ćwiczenie "Wyciskanie" nie ma żadnych serii/);
  });

  it("deletes before completing, the summary excludes the set, and no second delete follows", () => {
    const log: string[] = [];
    render(<Finish items={[item]} log={log} />);
    fireEvent.click(screen.getByText("delete"));
    fireEvent.click(screen.getByText("finish"));
    expect(log).toEqual(["delete:s1", "complete:1"]);
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS * 2));
    expect(log).toEqual(["delete:s1", "complete:1"]);
  });
});
