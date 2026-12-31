// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutItem, WorkoutSet } from "@/types";
import { PLATES_STORAGE_KEY } from "@/utils/plates";
import { PlatesLine } from "./PlatesLine";
import { WorkoutItemCard } from "./WorkoutItemCard";

const set = { id: "s1", itemId: "i1", setNumber: 1, weight: "85", repetitions: 5, createdAt: "", updatedAt: "" } as WorkoutSet;
const card = (name = "Przysiady ze sztangą") => {
  const item = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: "", updatedAt: "", exercise: { id: "e1", name, muscleGroups: ["QUADS"], equipment: "FREE_WEIGHT" }, sets: [set] } as unknown as WorkoutItem;
  return <WorkoutItemCard item={item} exerciseNumber={1} isCompleted={false} isExpanded onToggleExpand={vi.fn()} onUpdateSet={vi.fn()} onDeleteSet={vi.fn()} onAddSet={vi.fn()} onDeleteExercise={vi.fn()} onUpdateExerciseNotes={vi.fn()} />;
};

describe("plates for a barbell (#588, ADR 153)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("not shown until switched on, and never for dumbbells", () => {
    render(card());
    expect(screen.queryByTestId("plates")).toBeNull();
    cleanup();
    localStorage.setItem(PLATES_STORAGE_KEY, "1");
    render(card("Wyciskanie hantli"));
    expect(screen.queryByTestId("plates")).toBeNull();
  });

  it("draws the barbell and names the plates of one side; the bar is changed once and remembered", () => {
    localStorage.setItem(PLATES_STORAGE_KEY, "1");
    render(card());
    expect(screen.getByText("20 + 10 + 2,5")).toBeTruthy();
    fireEvent.click(screen.getByTestId("plates-bar"));
    fireEvent.click(screen.getByRole("button", { name: "15" }));
    expect(screen.getByText("20 + 15")).toBeTruthy();
    cleanup();
    render(card());
    expect(screen.getByTestId("plates-bar").textContent).toContain("Gryf 15 kg");
  });

  it("one barbell for two offered weights: a tap shows the other one", () => {
    render(<PlatesLine exercise={{ id: "e1", name: "Przysiady ze sztangą" }} weights={[60, 62.5]} />);
    const rects = () => screen.getByTestId("barbell").querySelectorAll("rect").length;
    const before = rects();
    expect(screen.getByRole("status").textContent).toBe("20kg na każdą stronę");
    fireEvent.click(screen.getByRole("button", { name: "62,5 kg" }));
    expect(screen.getByRole("status").textContent).toBe("20 + 1,25kg na każdą stronę");
    // One more plate on both ends, two shapes each.
    expect(rects()).toBe(before + 4);
  });

  it("says what the plates cannot make", () => {
    render(<PlatesLine exercise={{ id: "e1", name: "Przysiady ze sztangą" }} weights={[61]} />);
    expect(screen.getByRole("status").textContent).toBe("20kg na każdą stronę, brakuje 1 kg");
  });
});
