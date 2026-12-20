import { fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { themes } from "@/theme";
import { renderThemed } from "@/ui/testUtils";
import { BottomBar } from "./BottomBar";

jest.mock("expo-glass-effect", () => ({ GlassView: "GlassView", isGlassEffectAPIAvailable: () => false }));

const props = { activeTab: "trainings" as const, onTabPress: jest.fn() };
const texts = () => screen.getAllByText(/.+/).map((el) => el.props.children);

describe("BottomBar (#248)", () => {
  it("shows a labelled plus between two pairs of labelled tabs", async () => {
    const onAddWorkout = jest.fn();
    await renderThemed(<BottomBar {...props} onAddWorkout={onAddWorkout} />);
    expect(texts()).toEqual(["Start", "Treningi", "Trenuj", "Ćwiczenia", "Plany"]);
    // Without the system glass (older iOS, Android) the bar keeps the blur.
    expect(screen.queryByTestId("bar-glass")).toBeNull();
    await fireEvent.press(screen.getByTestId("bar-new-workout"));
    expect(onAddWorkout).toHaveBeenCalledTimes(1);
  });

  it("puts the running workout in the centre instead of the plus", async () => {
    await renderThemed(<BottomBar {...props} onAddWorkout={jest.fn()} workoutPill={<Text>01:05</Text>} />);
    expect(texts()).toEqual(["Start", "Treningi", "01:05", "Ćwiczenia", "Plany"]);
  });

  it("marks the active tab only by colour as a floating pill in a classic theme", async () => {
    await renderThemed(<BottomBar {...props} onAddWorkout={jest.fn()} />);
    expect(screen.queryByTestId("bar-flat")).toBeNull();
    expect(screen.queryByTestId(/^bar-indicator-/)).toBeNull();
    expect(screen.getByTestId("bar-tab-trainings")).not.toHaveStyle({ backgroundColor: themes.dark.colors.a1 });
  });

  it("fills the active tab in a `fill` theme", async () => {
    await renderThemed(<BottomBar {...props} onAddWorkout={jest.fn()} />, "grafit-dark");
    expect(screen.getByTestId("bar-tab-trainings")).toHaveStyle({ backgroundColor: themes["grafit-dark"].colors.a1 });
    expect(screen.getByText("Treningi")).toHaveStyle({ color: themes["grafit-dark"].colors.onAccent });
  });

  it("glues a flat bar to the bottom with an underline in a `bar` + `underline` theme", async () => {
    await renderThemed(<BottomBar {...props} activeTab="plans" onAddWorkout={jest.fn()} />, "bursztyn-dark");
    expect(screen.getByTestId("bar-flat")).toHaveStyle({ borderRadius: 0, borderTopWidth: 1 });
    expect(screen.getAllByTestId("bar-indicator-underline")).toHaveLength(1);
    // The centre button stays.
    expect(screen.getByTestId("bar-new-workout")).toBeOnTheScreen();
  });

  it("puts the active tab on a plate of its slot colour in Talerze", async () => {
    await renderThemed(<BottomBar {...props} activeTab="plans" onAddWorkout={jest.fn()} />, "talerze-dark");
    // Plany is the fifth slot: the white plate.
    expect(screen.getByTestId("bar-indicator-plate")).toHaveStyle({ backgroundColor: "#F5F5F0" });
  });

  it("draws a dot under the active label in a `dot` theme", async () => {
    await renderThemed(<BottomBar {...props} onAddWorkout={jest.fn()} />, "granat-dark");
    expect(screen.getAllByTestId("bar-indicator-dot")).toHaveLength(1);
  });

  it("Statystyki light up Treningi: they are its second view (ADR 057)", async () => {
    await renderThemed(<BottomBar {...props} activeTab="stats" onAddWorkout={jest.fn()} />);
    expect(screen.getByTestId("bar-tab-trainings").props.accessibilityState).toEqual({ selected: true });
  });
});
