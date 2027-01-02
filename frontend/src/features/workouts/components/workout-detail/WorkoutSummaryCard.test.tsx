// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Workout } from "@/types";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";

afterEach(cleanup);

const item = (exerciseId: string, name: string, equipment: string) => ({ id: exerciseId, exerciseId, exercise: { id: exerciseId, name, equipment, muscleGroups: [] }, sets: [] });
const workout = { id: "w", status: "COMPLETED", workoutDate: "2026-12-20T10:00:00.000Z", durationSeconds: 60, items: [item("a", "Ławka", "BARBELL"), item("b", "Podciąganie", "BODYWEIGHT")] } as unknown as Workout;

it("lists the records of a finished workout with their results, and nothing without one (#501)", () => {
  const { rerender } = render(<WorkoutSummaryCard workout={workout} records={[{ exerciseId: "a", weight: 62.5, reps: 3 }, { exerciseId: "b", weight: 5, reps: 8 }]} isEditMode={false} onStartEdit={vi.fn()} onOpenNotes={vi.fn()} onOpenDetails={vi.fn()} />);
  expect(screen.getByRole("heading").textContent).toBe("Nowe rekordy");
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Ławka62,5 kg × 3", "Podciąganie+5 kg × 8"]);
  // The date is in the header of the screen, so it is not repeated here (#475).
  expect(screen.queryByText(/2026/)).toBeNull();
  rerender(<WorkoutSummaryCard workout={workout} records={[]} isEditMode={false} onStartEdit={vi.fn()} onOpenNotes={vi.fn()} onOpenDetails={vi.fn()} />);
  expect(screen.queryByTestId("summary-records")).toBeNull();
});

it("one named button starts the edit mode, where every detail is a row (#695, #721)", () => {
  const onStartEdit = vi.fn();
  const onOpenDetails = vi.fn();
  const onOpenNotes = vi.fn();
  const card = (isEditMode: boolean) => <WorkoutSummaryCard workout={workout} records={[]} isEditMode={isEditMode} onStartEdit={onStartEdit} onOpenNotes={onOpenNotes} onOpenDetails={onOpenDetails} />;
  const { rerender } = render(card(false));
  expect(screen.getByText("Nie podano")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Edytuj trening" }));
  expect(onStartEdit).toHaveBeenCalledOnce();
  rerender(card(true));
  for (const name of [/^Nazwa/, /^Data/, /^Czas treningu/, /^Siłownia/]) fireEvent.click(screen.getByRole("button", { name }));
  expect(onOpenDetails).toHaveBeenCalledTimes(4);
  // A workout without a note had no way to get one after it was finished.
  fireEvent.click(screen.getByRole("button", { name: "Notatki Dodaj" }));
  expect(onOpenNotes).toHaveBeenCalledOnce();
});
