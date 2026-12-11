// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { computeWorkoutSummary } from "@/utils/workoutSummary";

const summary = computeWorkoutSummary(
  [
    {
      exerciseId: "e1",
      orderInWorkout: 1,
      exercise: { name: "Wyciskanie leżąc", muscleGroups: ["CHEST", "TRICEPS"] },
      sets: [
        { weight: "80", repetitions: 5 },
        { weight: "82.5", repetitions: 4 },
      ],
    },
  ],
  3725,
);

describe("WorkoutSummaryModal", () => {
  it("renders nothing without a summary", () => {
    render(<WorkoutSummaryModal summary={null} onClose={vi.fn()} />);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("shows duration, totals, exercises and muscle groups; Gotowe closes", () => {
    const onClose = vi.fn();
    render(<WorkoutSummaryModal summary={summary} onClose={onClose} />);
    expect(screen.getByTestId("summary-duration").textContent).toContain("1h 2min");
    expect(screen.getByTestId("summary-sets").textContent).toContain("2");
    expect(screen.getByTestId("summary-reps").textContent).toContain("9");
    expect(screen.getByTestId("summary-volume").textContent).toContain("730 kg");
    expect(screen.getByText("Wyciskanie leżąc")).toBeTruthy();
    expect(screen.getByText(/najlepsza 82,5 kg × 4/)).toBeTruthy();
    expect(screen.getByText("Klatka piersiowa · 2")).toBeTruthy();
    expect(screen.getByText("Triceps · 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("praises a workout with sets and stays quiet without them (#225)", () => {
    const { unmount } = render(<WorkoutSummaryModal summary={summary} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-cheer").textContent).toBe("Świetna sesja!");
    unmount();
    render(<WorkoutSummaryModal summary={computeWorkoutSummary([], 60)} onClose={vi.fn()} />);
    expect(screen.queryByTestId("summary-cheer")).toBeNull();
  });
});
