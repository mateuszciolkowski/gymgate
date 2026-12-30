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

const workout = { name: "Trening A", date: "2026-12-26T12:00:00.000Z" };
const send = vi.hoisted(() => vi.fn<(file: File) => Promise<void>>(async () => {}));
vi.mock("@/utils/shareWorkout", () => ({ drawShareCard: async (picture: unknown) => new File([], JSON.stringify(picture)), sendPicture: send }));
vi.mock("@/utils/account", async (original) => ({ ...(await original<object>()), apiRequest: async () => null }));

describe("WorkoutSummaryModal", () => {
  it("Udostępnij sends the picture of this workout; a workout without sets has nothing to send (#510)", async () => {
    const { unmount } = render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={summary} onReopen={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij" }));
    expect(await screen.findByRole("img", { name: "Podgląd zdjęcia z treningu" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wyślij zdjęcie" }));
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0]![0].name).toContain("Trening A");
    // Closing it goes back to the summary, not out of the workout.
    fireEvent.click(screen.getByRole("button", { name: /Zamknij/ }));
    expect(screen.getByTestId("workout-summary")).toBeTruthy();
    unmount();
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={computeWorkoutSummary([], 60)} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Udostępnij" })).toBeNull();
  });

  it("renders nothing without a summary", () => {
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={null} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("shows duration, reps and exercises, without set totals or muscle groups; Gotowe closes", () => {
    const onClose = vi.fn();
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={summary} onReopen={vi.fn()} onClose={onClose} />);
    expect(screen.getByTestId("summary-duration").textContent).toContain("1 h 2 min");
    expect(screen.getByTestId("summary-reps").textContent).toContain("9");
    expect(screen.queryByTestId("summary-sets")).toBeNull();
    expect(screen.queryByTestId("summary-volume")).toBeNull();
    expect(screen.getByText("Wyciskanie leżąc")).toBeTruthy();
    // Outside the part that scrolls, so always in view (#634).
    expect(screen.getByTestId("workout-summary").contains(screen.getByRole("button", { name: "Gotowe" }))).toBe(false);
    expect(screen.getByText(/2 serie · najlepsza 82,5 kg × 4/)).toBeTruthy();
    expect(screen.queryByText("Grupy mięśniowe")).toBeNull();
    expect(screen.queryByTestId("summary-plan")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("praises a workout with sets and stays quiet without them (#225)", () => {
    const { unmount } = render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={summary} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-cheer").textContent).toBe("Świetny trening!");
    unmount();
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={computeWorkoutSummary([], 60)} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("summary-cheer")).toBeNull();
  });

  it("says how much of the plan was done and does not overpraise a short workout (#475)", () => {
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={{ ...summary, plan: { done: 1, total: 7 } }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-plan").textContent).toBe("1 z 7 ćwiczeń z planu");
    expect(screen.getByTestId("summary-cheer").textContent).toBe("Krótszy trening też się liczy!");
  });

  const now = { id: "now", workoutDate: "2026-03-10T10:00:00.000Z", items: [{ exerciseId: "e1", sets: [{ weight: "82.5", repetitions: 4 }] }] };
  it("marks a record and shows no volume change (#203)", () => {
    const last = [{ id: "w0", status: "COMPLETED", workoutDate: "2026-03-01T10:00:00.000Z", items: [{ exerciseId: "e1", sets: [{ weight: "80", repetitions: 8 }] }] }];
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={{ ...summary, comparisons: summaryRecords(summary.exercises, now, last) }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId("summary-record-e1").textContent).toBe("Rekord");
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });

  it("shows no record without history", () => {
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={{ ...summary, comparisons: summaryRecords(summary.exercises, now, []) }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("summary-record-e1")).toBeNull();
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });

  it("compares the lifted kilograms to a thing at once, with its drawing (#660)", () => {
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={summary} onReopen={vi.fn()} onClose={vi.fn()} />);
    const row = screen.getByTestId("lifted-row");
    expect(row.textContent).toContain("To tyle, co 3 motocykle");
    expect(row.querySelector("img")!.getAttribute("src")).toContain("motorcycle");
  });

  it("has no kilograms to show without load (#598)", () => {
    render(<WorkoutSummaryModal workoutId="w1" workout={workout} summary={{ ...summary, lifted: 0 }} onReopen={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByTestId("lifted-row")).toBeNull();
  });
});
