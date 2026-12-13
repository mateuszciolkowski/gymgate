import { screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { BottomBar } from "./BottomBar";

jest.mock("expo-glass-effect", () => ({ GlassView: "GlassView", isGlassEffectAPIAvailable: () => true }));

it("uses the system Liquid Glass where iOS has it, with every tab still there (#155)", async () => {
  await renderThemed(<BottomBar activeTab="trainings" onTabPress={jest.fn()} onAddWorkout={jest.fn()} />);
  expect(screen.getByTestId("bar-glass")).toBeOnTheScreen();
  expect(screen.getAllByRole("tab")).toHaveLength(4);
});
