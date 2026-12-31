import { fireEvent, screen } from "@testing-library/react-native";
import type { Workout } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";

const item = (exerciseId: string, name: string, equipment: string) => ({ id: exerciseId, exerciseId, exercise: { id: exerciseId, name, equipment, muscleGroups: [] }, sets: [] });
const workout = { id: "w", status: "COMPLETED", workoutDate: "2026-12-20T10:00:00.000Z", durationSeconds: 60, items: [item("a", "Ławka", "BARBELL"), item("b", "Podciąganie", "BODYWEIGHT")] } as unknown as Workout;

it("lists the records of a finished workout with their results, and nothing without one (#501)", async () => {
  const view = await renderThemed(<WorkoutSummaryCard workout={workout} records={[{ exerciseId: "a", weight: 62.5, reps: 3 }, { exerciseId: "b", weight: 5, reps: 8 }]} onOpenNotes={jest.fn()} onOpenDetails={jest.fn()} />);
  expect(screen.getByTestId("summary-records")).toHaveTextContent("Nowe rekordyŁawka62,5 kg × 3Podciąganie+5 kg × 8");
  // The date is in the header of the screen, so it is not repeated here (#475).
  expect(screen.queryByText(/2026/)).toBeNull();
  await view.unmount();
  await renderThemed(<WorkoutSummaryCard workout={workout} records={[]} onOpenNotes={jest.fn()} onOpenDetails={jest.fn()} />);
  expect(screen.queryByTestId("summary-records")).toBeNull();
});

it("names the way to change the gym, also when none was given (#695)", async () => {
  const onOpenDetails = jest.fn();
  await renderThemed(<WorkoutSummaryCard workout={workout} records={[]} onOpenNotes={jest.fn()} onOpenDetails={onOpenDetails} />);
  expect(screen.getByText("Nie podano")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Zmień siłownię, datę lub czas"));
  expect(onOpenDetails).toHaveBeenCalledTimes(1);
});
