import { fireEvent, screen } from "@testing-library/react-native";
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

const renderDrawer = (isOpen: boolean, onClients?: () => void, onTutorial?: () => void) =>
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
        onClients={onClients}
        onTutorial={onTutorial}
      />
    </SafeAreaProvider>,
  );

describe("Drawer accessibility (#175)", () => {
  it("'Samouczek' is one of the buttons of the menu (ADR 116)", async () => {
    const onTutorial = jest.fn();
    await renderDrawer(true, undefined, onTutorial);
    await fireEvent.press(screen.getByTestId("drawer-item-tutorial"));
    expect(onTutorial).toHaveBeenCalledTimes(1);
  });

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

describe("„Podopieczni” in the menu (ADR 074)", () => {
  it("shows only to a coach and opens the panel", async () => {
    const open = jest.fn();
    const { unmount } = await renderDrawer(true);
    expect(screen.queryByTestId("drawer-item-clients")).toBeNull();
    await unmount();
    await renderDrawer(true, open);
    await fireEvent.press(screen.getByTestId("drawer-item-clients"));
    expect(open).toHaveBeenCalledTimes(1);
  });
});
