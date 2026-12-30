// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Workout } from "@/types/workout";
import { MusclesCard } from "./MusclesCard";

afterEach(cleanup);
const done = (daysAgo: number, group: string) =>
  ({
    id: `${daysAgo}`,
    status: "COMPLETED",
    workoutDate: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    items: [{ exercise: { muscleGroups: [group] }, sets: [{}, {}] }],
  }) as unknown as Workout;

it("shows the parts of the last 7 days, then of 30 days (#239)", () => {
  render(<MusclesCard workouts={[done(1, "CHEST"), done(20, "BICEPS")]} />);
  expect(screen.queryByTestId("muscle-map")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Partie mięśni" }));
  expect(screen.getAllByRole("listitem").map((e) => e.textContent)).toEqual(["Klatka piersiowa 2"]);
  fireEvent.click(screen.getByRole("button", { name: "30 dni" }));
  expect(screen.getAllByRole("listitem").map((e) => e.textContent)).toEqual(["Klatka piersiowa 2", "Biceps 2"]);
});

it("says when the last 7 days are empty, and disappears after 30", () => {
  const { rerender } = render(<MusclesCard workouts={[done(20, "BICEPS")]} />);
  fireEvent.click(screen.getByRole("button", { name: "Partie mięśni" }));
  expect(screen.getByText("W ostatnich 7 dniach bez treningu.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pokaż 30 dni" }));
  expect(screen.queryByText("W ostatnich 7 dniach bez treningu.")).toBeNull();
  rerender(<MusclesCard workouts={[done(40, "BICEPS")]} />);
  expect(screen.queryByText("Partie mięśni")).toBeNull();
});
