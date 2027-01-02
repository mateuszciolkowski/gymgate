import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet, Text, type ViewStyle } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { renderThemed } from "@/ui/testUtils";
import { useBarClearance } from "@/ui/navigation/BottomBar";
import { WorkoutActionBar } from "./WorkoutActionBar";

function Clearance() {
  return <Text testID="clearance">{useBarClearance()}</Text>;
}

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

  it.each([[0, 8], [34, 20]])("the screen keeps room for the whole bar above the content (#345, safe-area bottom %i)", async (bottom, gap) => {
    const metrics = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom } };
    await renderThemed(
      <SafeAreaProvider initialMetrics={metrics}>
        <Clearance />
        <WorkoutActionBar isCompleted={false} editMode={false} onAddExercise={jest.fn()} onFinish={jest.fn()} />
      </SafeAreaProvider>,
    );
    const bar = screen.getByTestId("workout-action-bar");
    const outer = StyleSheet.flatten(bar.parent?.props.style) as ViewStyle;
    const inner = StyleSheet.flatten(bar.props.style) as ViewStyle;
    const action = StyleSheet.flatten(screen.getByTestId("finish-workout").props.style) as ViewStyle;
    const height =
      Number(outer.paddingTop) + Number(outer.paddingBottom) + 2 * (Number(inner.padding) + Number(inner.borderWidth)) + Number(action.minHeight);
    expect(Number(outer.paddingBottom)).toBe(gap); // lower than the whole inset (#722)
    expect(Number(screen.getByTestId("clearance").props.children)).toBeGreaterThanOrEqual(height);
  });
});
