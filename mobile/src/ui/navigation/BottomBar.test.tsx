import { fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { renderThemed } from "@/ui/testUtils";
import { BottomBar } from "./BottomBar";

jest.mock("expo-glass-effect", () => ({ GlassView: "GlassView", isGlassEffectAPIAvailable: () => false }));

const props = { activeTab: "trainings" as const, onTabPress: jest.fn() };
const texts = () => screen.getAllByText(/.+/).map((el) => el.props.children);

describe("BottomBar (#248)", () => {
  it("shows a labelled plus between two pairs of labelled tabs", async () => {
    const onAddWorkout = jest.fn();
    await renderThemed(<BottomBar {...props} onAddWorkout={onAddWorkout} />);
    expect(texts()).toEqual(["Treningi", "Ćwiczenia", "Trenuj", "Plany", "Statystyki"]);
    // Without the system glass (older iOS, Android) the bar keeps the blur.
    expect(screen.queryByTestId("bar-glass")).toBeNull();
    await fireEvent.press(screen.getByTestId("bar-new-workout"));
    expect(onAddWorkout).toHaveBeenCalledTimes(1);
  });

  it("puts the running workout in the centre instead of the plus", async () => {
    await renderThemed(<BottomBar {...props} onAddWorkout={jest.fn()} workoutPill={<Text>01:05</Text>} />);
    expect(texts()).toEqual(["Treningi", "Ćwiczenia", "01:05", "Plany", "Statystyki"]);
  });
});
