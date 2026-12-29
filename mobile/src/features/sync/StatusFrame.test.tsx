import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { NavContext } from "@/ui/navigation/NavContext";
import { StatusFrame } from "./StatusFrame";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/providers", () => ({
  useSession: () => ({ state: { status: "active" } }),
  useSync: () => ({ state: { pending: 0 }, offline: false }),
  useDbQuery: () => [],
}));

const nav = (onTabScreen: boolean, openDrawer = jest.fn()) => ({ drawerOpen: false, openDrawer, closeDrawer: jest.fn(), onTabScreen, lastTab: "home" as const });

describe("StatusFrame ☰ button (#141)", () => {
  it("opens the drawer from the top strip on a tab screen", async () => {
    const openDrawer = jest.fn();
    await renderThemed(
      <NavContext.Provider value={nav(true, openDrawer)}>
        <StatusFrame>{null}</StatusFrame>
      </NavContext.Provider>,
    );
    await fireEvent.press(screen.getByTestId("top-menu"));
    expect(openDrawer).toHaveBeenCalled();
    expect(screen.getByTestId("sync-status-chip")).toBeOnTheScreen();
  });

  it("is hidden on sub-screens, which have their back button", async () => {
    await renderThemed(
      <NavContext.Provider value={nav(false)}>
        <StatusFrame>{null}</StatusFrame>
      </NavContext.Provider>,
    );
    expect(screen.queryByTestId("top-menu")).toBeNull();
  });
});
