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

const workout = { name: "Trening A", date: "2026-12-26T12:00:00.000Z" };
const mockShare = jest.fn(async () => {});
jest.mock("./ShareCard", () => ({
  ShareCard: ({ ref, shapes }: { ref: { current: unknown }; shapes: unknown[] }) => {
    ref.current = { share: () => mockShare(...([JSON.stringify(shapes)] as unknown as [])) };
    return null;
  },
}));

describe("WorkoutSummaryModal", () => {
  it("Udostępnij sends the picture of this workout; a workout without sets has nothing to send (#510)", async () => {
    const view = await renderThemed(<WorkoutSummaryModal workout={workout} summary={summary} onReopen={jest.fn()} onClose={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("workout-summary-share"));
    expect(mockShare).toHaveBeenCalledWith(expect.stringContaining("Trening A"));
    await view.unmount();
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={computeWorkoutSummary([], 60)} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("workout-summary-share")).toBeNull();
  });

  it("a quiet line says whether the workout counts to the week and changes it with one tap (ADR 125)", async () => {
    const onOutsideGoal = jest.fn();
    const props = { workout, summary, onReopen: jest.fn(), onClose: jest.fn(), onOutsideGoal };
    const view = await renderThemed(<WorkoutSummaryModal {...props} />);
    expect(screen.getByTestId("summary-goal")).toHaveTextContent(/Liczy się do celu tygodnia\..*Nie licz/);
    await fireEvent.press(screen.getByTestId("summary-goal-toggle"));
    expect(onOutsideGoal).toHaveBeenLastCalledWith(true);
    await view.unmount();
    await renderThemed(<WorkoutSummaryModal {...props} outsideGoal />);
    expect(screen.getByTestId("summary-goal")).toHaveTextContent(/Ten trening jest poza celem tygodnia\..*Licz/);
    await fireEvent.press(screen.getByTestId("summary-goal-toggle"));
    expect(onOutsideGoal).toHaveBeenLastCalledWith(false);
  });

  it("renders nothing without a summary", async () => {
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={null} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });

  it("shows duration, reps and exercises, without set totals or muscle groups; Gotowe closes", async () => {
    const onClose = jest.fn();
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={summary} onReopen={jest.fn()} onClose={onClose} />);
    expect(screen.getByText("1 h 2 min")).toBeOnTheScreen();
    expect(screen.getByTestId("summary-reps")).toHaveTextContent("Powtórzenia9");
    expect(screen.queryByTestId("summary-sets")).toBeNull();
    expect(screen.queryByTestId("summary-volume")).toBeNull();
    expect(screen.getByText("Wyciskanie leżąc")).toBeOnTheScreen();
    expect(screen.queryByTestId("lifted-picture")).toBeNull(); // behind its button (ADR 119)
    expect(screen.getByText(/2 serie · najlepsza 82,5 kg × 4/)).toBeOnTheScreen();
    expect(screen.queryByText("Grupy mięśniowe")).toBeNull();
    expect(screen.queryByTestId("summary-plan")).toBeNull();
    await fireEvent.press(screen.getByTestId("workout-summary-done"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("praises a workout with sets and stays quiet without them (#225)", async () => {
    const view = await renderThemed(<WorkoutSummaryModal workout={workout} summary={summary} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByTestId("summary-cheer")).toHaveTextContent("Świetny trening!");
    await view.unmount();
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={computeWorkoutSummary([], 60)} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("summary-cheer")).toBeNull();
  });

  it("says how much of the plan was done and does not overpraise a short workout (#475)", async () => {
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={{ ...summary, plan: { done: 1, total: 7 } }} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByTestId("summary-plan")).toHaveTextContent("1 z 7 ćwiczeń z planu");
    expect(screen.getByTestId("summary-cheer")).toHaveTextContent("Krótszy trening też się liczy!");
  });

  it("marks a record and shows no volume change (#203)", async () => {
    const last = [{ id: "w0", status: "COMPLETED", workoutDate: "2026-03-01T10:00:00.000Z", items: [{ exerciseId: "e1", sets: [{ weight: "80", repetitions: 8 }] }] }];
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={{ ...summary, comparisons: summaryRecords(summary.exercises, last, "now") }} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByTestId("summary-record-e1")).toHaveTextContent("Rekord");
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });

  it("shows no record without history", async () => {
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={{ ...summary, comparisons: summaryRecords(summary.exercises, [], "now") }} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("summary-record-e1")).toBeNull();
    expect(screen.queryByTestId("summary-change-e1")).toBeNull();
  });

  it("compares the lifted kilograms to a thing behind a quiet button (#598)", async () => {
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={summary} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("lifted-picture")).toBeNull();
    await fireEvent.press(screen.getByTestId("lifted-toggle"));
    expect(screen.getByTestId("lifted-text")).toHaveTextContent("To tyle, co 3 motocykle");
  });

  it("has no kilograms to show without load (#598)", async () => {
    await renderThemed(<WorkoutSummaryModal workout={workout} summary={{ ...summary, lifted: 0 }} onReopen={jest.fn()} onClose={jest.fn()} />);
    expect(screen.queryByTestId("lifted-toggle")).toBeNull();
  });
});
