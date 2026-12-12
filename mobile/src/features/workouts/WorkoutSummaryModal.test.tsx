import { fireEvent, screen } from "@testing-library/react-native";
import { computeWorkoutSummary, summaryRecords } from "@/domain/workoutSummary";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";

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
  it("renders nothing without a summary", async () => {
    await renderThemed(<WorkoutSummaryModal summary={null} onClose={jest.fn()} />);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("shows duration, reps and exercises, without set/volume totals or muscle groups; Gotowe closes", async () => {
    const onClose = jest.fn();
    await renderThemed(<WorkoutSummaryModal summary={summary} onClose={onClose} />);
    expect(screen.getByText("1h 2min")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-reps")).toHaveTextContent("Powtórzenia9");
    expect(screen.queryByTestId("summary-sets")).toBeNull();
    expect(screen.queryByTestId("summary-volume")).toBeNull();
    expect(screen.getByText("Wyciskanie leżąc")).toBeOnTheScreen();
    expect(screen.getByText(/najlepsza 82,5 kg × 4/)).toBeOnTheScreen();
    expect(screen.getByText(/2 serie · 730 kg/)).toBeOnTheScreen();
    expect(screen.queryByText("Grupy mięśniowe")).toBeNull();
    await fireEvent.press(screen.getByTestId("workout-summary-done"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("praises a workout with sets and stays quiet without them (#225)", async () => {
    const view = await renderThemed(<WorkoutSummaryModal summary={summary} onClose={jest.fn()} />);
    expect(screen.getByTestId("summary-cheer")).toHaveTextContent("Świetna sesja!");
    await view.unmount();
    await renderThemed(<WorkoutSummaryModal summary={computeWorkoutSummary([], 60)} onClose={jest.fn()} />);
    expect(screen.queryByTestId("summary-cheer")).toBeNull();
  });

  it("marks a record and the volume change vs last time (#203)", async () => {
    const last = [{ id: "w0", status: "COMPLETED", workoutDate: "2026-03-01T10:00:00.000Z", items: [{ exerciseId: "e1", sets: [{ weight: "80", repetitions: 8 }] }] }];
    await renderThemed(<WorkoutSummaryModal summary={{ ...summary, comparisons: summaryRecords(summary.exercises, last, "now") }} onClose={jest.fn()} />);
    expect(screen.getByTestId("summary-record-e1")).toHaveTextContent("Rekord");
    expect(screen.getByTestId("summary-change-e1")).toHaveTextContent("+14% objętości vs ostatnio");
  });

  it("shows neither without history", async () => {
    await renderThemed(<WorkoutSummaryModal summary={{ ...summary, comparisons: summaryRecords(summary.exercises, [], "now") }} onClose={jest.fn()} />);
    expect(screen.queryByTestId("summary-record-e1")).toBeNull();
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });
});
