import { fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { StarterPlanCard } from "./StarterPlanCard";

const plan = (id: string, name: string, items = 5): WorkoutPlan =>
  ({ id, name, shortName: "FBW Trening A", creatorUserId: null, isPublic: true, isFavorite: false, items: Array(items).fill({}), createdAt: "", updatedAt: "" }) as WorkoutPlan;
const plans = [plan("m", "FBW Mężczyzna - Trening A - v1", 6), plan("w", "FBW Kobieta - Trening A - v1")];

describe("StarterPlanCard (#209)", () => {
  it("men/women, then Rozpocznij starts that built-in plan", async () => {
    const onStart = jest.fn();
    await renderThemed(<StarterPlanCard plans={plans} onStart={onStart} onEmptyWorkout={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("starter-men"));
    expect(screen.getByText(/FBW Trening A · 6 ćwiczeń/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("starter-start"));
    expect(onStart).toHaveBeenCalledWith(plans[0]);
  });

  it("Wróć goes back to the choice; Pusty trening opens a blank one", async () => {
    const onEmpty = jest.fn();
    await renderThemed(<StarterPlanCard plans={plans} onStart={jest.fn()} onEmptyWorkout={onEmpty} />);
    await fireEvent.press(screen.getByTestId("starter-women"));
    await fireEvent.press(screen.getByTestId("starter-back"));
    expect(screen.getByTestId("starter-men")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("starter-empty"));
    expect(onEmpty).toHaveBeenCalledTimes(1);
  });

  it("without built-in plans on the device only the blank workout is offered", async () => {
    await renderThemed(<StarterPlanCard plans={[]} onStart={jest.fn()} onEmptyWorkout={jest.fn()} />);
    expect(screen.queryByTestId("starter-men")).toBeNull();
    expect(screen.getByTestId("starter-empty")).toBeOnTheScreen();
  });
});
