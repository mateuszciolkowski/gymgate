// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutItem } from "@/types";
import { WorkoutItemHeader } from "./WorkoutItemHeader";

const item: WorkoutItem = {
  id: "i1",
  workoutId: "w1",
  exerciseId: "e1",
  orderInWorkout: 0,
  createdAt: "2026-01-10T00:00:00.000Z",
  updatedAt: "2026-01-10T00:00:00.000Z",
  exercise: { id: "e1", name: "Przysiad", muscleGroups: [] },
  sets: [],
};

describe("WorkoutItemHeader", () => {
  afterEach(cleanup);

  it("is one real button that says whether it is open, with '⋯' beside it", () => {
    const onToggle = vi.fn();
    const ui = (isExpanded: boolean) => (
      <WorkoutItemHeader item={item} exerciseNumber={1} targetSets={3} planned isExpanded={isExpanded} canEdit canSwap onToggle={onToggle} onOpenSwap={() => {}} onDelete={() => {}} />
    );
    const { rerender } = render(ui(false));
    // A native button answers to both Enter and Space.
    const toggle = screen.getByRole("button", { name: "Przysiad" });
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    // A closed exercise is one row: its actions come with opening it (ADR 080).
    expect(screen.queryByRole("button", { name: "Więcej akcji" })).toBeNull();
    rerender(ui(true));
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const more = screen.getByRole("button", { name: "Więcej akcji" });
    expect(more.parentElement!.closest("button, [role=button]")).toBeNull();
    fireEvent.click(more);
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
