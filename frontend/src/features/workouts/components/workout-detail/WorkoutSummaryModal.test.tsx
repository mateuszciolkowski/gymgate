// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { computeWorkoutSummary, summaryRecords } from "@/utils/workoutSummary";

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
    render(<WorkoutSummaryModal summary={null} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("shows duration, reps and exercises, without set totals or muscle groups; Gotowe closes", () => {
    const onClose = vi.fn();
    render(<WorkoutSummaryModal summary={summary} onReopen={vi.fn()} onClose={onClose} />);
    expect(screen.getByTestId("summary-duration").textContent).toContain("1 h 2 min");
    expect(screen.getByTestId("summary-reps").textContent).toContain("9");
    expect(screen.queryByTestId("summary-sets")).toBeNull();
    expect(screen.queryByTestId("summary-volume")).toBeNull();
    expect(screen.getByText("Wyciskanie leżąc")).toBeTruthy();
    expect(screen.queryByText(/730/)).toBeNull();
    expect(screen.getByText(/2 serie · najlepsza 82,5 kg × 4/)).toBeTruthy();
    expect(screen.queryByText("Grupy mięśniowe")).toBeNull();
    expect(screen.queryByTestId("summary-plan")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("praises a workout with sets and stays quiet without them (#225)", () => {
    const { unmount } = render(<WorkoutSummaryModal summary={summary} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-cheer").textContent).toBe("Świetna sesja!");
    unmount();
    render(<WorkoutSummaryModal summary={computeWorkoutSummary([], 60)} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("summary-cheer")).toBeNull();
  });

  it("says how much of the plan was done and does not overpraise a short workout (#475)", () => {
    render(<WorkoutSummaryModal summary={{ ...summary, plan: { done: 1, total: 7 } }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-plan").textContent).toBe("1 z 7 ćwiczeń z planu");
    expect(screen.getByTestId("summary-cheer").textContent).toBe("Krótszy trening też się liczy!");
  });

  it("marks a record and shows no volume change (#203)", () => {
    const last = [{ id: "w0", status: "COMPLETED", workoutDate: "2026-03-01T10:00:00.000Z", items: [{ exerciseId: "e1", sets: [{ weight: "80", repetitions: 8 }] }] }];
    render(<WorkoutSummaryModal summary={{ ...summary, comparisons: summaryRecords(summary.exercises, last, "now") }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-record-e1").textContent).toBe("Rekord");
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });

  it("shows no record without history", () => {
    render(<WorkoutSummaryModal summary={{ ...summary, comparisons: summaryRecords(summary.exercises, [], "now") }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("summary-record-e1")).toBeNull();
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });
});
