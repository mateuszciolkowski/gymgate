import { fireEvent, screen } from "@testing-library/react-native";
import { computeWorkoutSummary } from "@/domain/workoutSummary";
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

  it("shows duration, totals, exercises and muscle groups; Gotowe closes", async () => {
    const onClose = jest.fn();
    await renderThemed(<WorkoutSummaryModal summary={summary} onClose={onClose} />);
    expect(screen.getByText("1h 2min")).toBeOnTheScreen();
    expect(screen.getByText("730 kg")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-sets")).toHaveTextContent("Serie2");
    expect(screen.getByTestId("summary-reps")).toHaveTextContent("Powtórzenia9");
    expect(screen.getByText("Wyciskanie leżąc")).toBeOnTheScreen();
    expect(screen.getByText(/najlepsza 82,5 kg × 4/)).toBeOnTheScreen();
    expect(screen.getByText("Klatka piersiowa · 2")).toBeOnTheScreen();
    expect(screen.getByText("Triceps · 2")).toBeOnTheScreen();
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
});
