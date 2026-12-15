import { screen } from "@testing-library/react-native";
import { makeMutable } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { renderThemed } from "../testUtils";
import { Drawer } from "./Drawer";

// Gestures are native-only; the a11y props under test do not depend on them.
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));

const frame = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const renderDrawer = (isOpen: boolean) =>
  renderThemed(
    <SafeAreaProvider initialMetrics={frame}>
      <Drawer
        progress={makeMutable(isOpen ? 1 : 0)}
        isOpen={isOpen}
        edgeEnabled
        activeTab={null}
        user={null}
        onOpened={() => {}}
        onClose={() => {}}
        onNavigate={() => {}}
        onLogout={() => {}}
      />
    </SafeAreaProvider>,
  );

describe("Drawer accessibility (#175)", () => {
  it("is hidden from the accessibility tree while closed", async () => {
    await renderDrawer(false);
    const panel = screen.getByTestId("drawer-panel", { includeHiddenElements: true });
    expect(panel.props.accessibilityElementsHidden).toBe(true);
    expect(panel.props.importantForAccessibility).toBe("no-hide-descendants");
  });

  it("is exposed and modal while open", async () => {
    await renderDrawer(true);
    const panel = screen.getByTestId("drawer-panel");
    expect(panel.props.accessibilityElementsHidden).toBe(false);
    expect(panel.props.importantForAccessibility).toBe("yes");
    expect(panel.props.accessibilityViewIsModal).toBe(true);
  });
});
