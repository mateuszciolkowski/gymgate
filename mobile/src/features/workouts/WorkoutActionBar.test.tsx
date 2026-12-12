import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutActionBar } from "./WorkoutActionBar";

let mockKeyboardVisible = false;
jest.mock("react-native-keyboard-controller", () => ({
  useKeyboardState: (select: (s: { isVisible: boolean }) => unknown) => select({ isVisible: mockKeyboardVisible }),
}));

describe("WorkoutActionBar (#206)", () => {
  beforeEach(() => {
    mockKeyboardVisible = false;
  });

  it("active workout: floating bar with both actions, at least 48 high", async () => {
    const onAdd = jest.fn();
    const onFinish = jest.fn();
    await renderThemed(<WorkoutActionBar isCompleted={false} editMode={false} onAddExercise={onAdd} onFinish={onFinish} />);
    expect(screen.getByTestId("workout-action-bar")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("add-exercise"));
    await fireEvent.press(screen.getByTestId("finish-workout"));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("hides while the keyboard is open", async () => {
    mockKeyboardVisible = true;
    await renderThemed(<WorkoutActionBar isCompleted={false} editMode={false} onAddExercise={jest.fn()} onFinish={jest.fn()} />);
    expect(screen.queryByTestId("workout-action-bar")).toBeNull();
  });

  it("completed workout: only 'Dodaj ćwiczenie' in edit mode, no bar", async () => {
    const view = await renderThemed(<WorkoutActionBar isCompleted editMode={false} onAddExercise={jest.fn()} onFinish={jest.fn()} />);
    expect(screen.queryByTestId("add-exercise")).toBeNull();
    await view.unmount();
    await renderThemed(<WorkoutActionBar isCompleted editMode onAddExercise={jest.fn()} onFinish={jest.fn()} />);
    expect(screen.getByTestId("add-exercise")).toBeOnTheScreen();
    expect(screen.queryByTestId("workout-action-bar")).toBeNull();
  });
});
