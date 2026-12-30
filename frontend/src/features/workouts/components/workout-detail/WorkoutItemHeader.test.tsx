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
      <WorkoutItemHeader item={item} exerciseNumber={1} targetSets={3} isExpanded={isExpanded} canEdit canSwap onToggle={onToggle} onOpenSwap={() => {}} onDelete={() => {}} />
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

  it("keeps rare actions behind 'Więcej', and a single one in the menu itself (#634)", () => {
    const onToggleTimed = vi.fn();
    const ui = (rare: object) => (
      <WorkoutItemHeader item={item} exerciseNumber={1} targetSets={3} isExpanded canEdit canSwap={false} onToggle={() => {}} onOpenSwap={() => {}} onDelete={() => {}} {...rare} />
    );
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    const { rerender } = render(ui({ onToggleTimed, onOpenSuperset: () => {} }));
    click("Więcej akcji");
    expect(screen.queryByText("Zapisuj czas, nie powtórzenia")).toBeNull();
    click("Więcej");
    expect(screen.queryByText("Usuń ćwiczenie")).toBeNull();
    click("Wróć");
    expect(screen.getByText("Usuń ćwiczenie")).toBeTruthy();
    click("Więcej");
    click("Zapisuj czas, nie powtórzenia");
    expect(onToggleTimed).toHaveBeenCalledTimes(1);
    // Opened again, the menu starts from its first step.
    click("Więcej akcji");
    expect(screen.getByText("Usuń ćwiczenie")).toBeTruthy();
    rerender(ui({ onToggleTimed }));
    expect(screen.queryByRole("button", { name: "Więcej" })).toBeNull();
    expect(screen.getByText("Zapisuj czas, nie powtórzenia")).toBeTruthy();
  });
});
