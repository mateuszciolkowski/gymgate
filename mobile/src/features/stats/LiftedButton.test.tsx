import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { LiftedButton } from "./LiftedButton";

const workout = (workoutDate: string, reps: number) => ({ status: "COMPLETED", workoutDate, items: [{ exercise: { name: "Przysiad" }, sets: [{ weight: "100", repetitions: reps }] }] });

describe("LiftedButton (#598)", () => {
  it("opens the comparison for everything and switches to this month", async () => {
    await renderThemed(<LiftedButton unit="kg" workouts={[workout(new Date().toISOString(), 3), workout("2020-01-10T12:00:00Z", 60)]} />);
    await fireEvent.press(screen.getByTestId("open-lifted"));
    expect(screen.getByTestId("lifted-text")).toHaveTextContent("To więcej, niż waży słoń");
    await fireEvent.press(screen.getByTestId("lifted-month"));
    expect(screen.getByTestId("lifted-text")).toHaveTextContent("To więcej, niż waży motocykl");
  });

  it("is not there without any load", async () => {
    await renderThemed(<LiftedButton unit="kg" workouts={[]} />);
    expect(screen.queryByTestId("open-lifted")).toBeNull();
  });
});
