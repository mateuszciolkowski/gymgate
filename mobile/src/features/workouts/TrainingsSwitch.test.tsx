import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { TrainingsSwitch } from "./TrainingsSwitch";

const mockRouter = { navigate: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

describe("TrainingsSwitch (ADR 057)", () => {
  it("marks the current view and opens the other one", async () => {
    await renderThemed(<TrainingsSwitch value="stats" />);
    expect(screen.getByTestId("trainings-switch-stats").props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId("trainings-switch-stats"));
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("trainings-switch-trainings"));
    expect(mockRouter.navigate).toHaveBeenCalledWith("/trainings");
  });
});
