// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Workout } from "@/types/workout";
import { WeeklyChartsCard } from "./WeeklyChartsCard";

afterEach(cleanup);
const now = new Date("2026-05-13T10:00:00Z");
const done = (date: string, group: string, sets: number, weight = "100") =>
  ({
    id: date,
    status: "COMPLETED",
    workoutDate: date,
    items: [{ exercise: { muscleGroups: [group], primaryMuscleGroups: [group] }, sets: Array.from({ length: sets }, () => ({ weight, repetitions: 10 })) }],
  }) as unknown as Workout;

it("lists the sets per primary muscle group of the last 4 weeks (#343)", () => {
  render(<WeeklyChartsCard now={now} workouts={[done("2026-05-12T10:00:00Z", "CHEST", 3), done("2026-04-01T10:00:00Z", "BICEPS", 2, "20")]} />);
  expect(screen.queryByText(/Objętość/)).toBeNull();
  expect(screen.queryByText(/ t$/)).toBeNull();
  const rows = within(screen.getByRole("list")).getAllByRole("listitem").map((e) => e.textContent);
  expect(rows).toEqual(["Klatka piersiowa3"]);
});

it("says so when there are no workouts", () => {
  render(<WeeklyChartsCard now={now} workouts={[]} />);
  expect(screen.getByText("Brak treningów w ostatnich 4 tygodniach.")).toBeTruthy();
});
