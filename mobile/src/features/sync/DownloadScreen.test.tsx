import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { DownloadScreen } from "./DownloadScreen";

const mockLogout = jest.fn().mockResolvedValue(undefined);
const mockRequestSync = jest.fn();
const mockSync = { engine: { requestSync: mockRequestSync } as unknown, state: { status: "syncing" }, offline: false };
jest.mock("@/providers", () => ({ useSession: () => ({ logout: mockLogout }), useSync: () => mockSync }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSync.state = { status: "syncing" };
  mockSync.offline = false;
});

describe("DownloadScreen", () => {
  it("shows no actions while the download is running", async () => {
    await renderThemed(<DownloadScreen />);
    expect(screen.getByText("To zajmie chwilę przy pierwszym logowaniu.")).toBeOnTheScreen();
    expect(screen.queryByText("Spróbuj ponownie")).toBeNull();
    expect(screen.queryByText("Wyloguj się")).toBeNull();
  });
  it("after an error 'Spróbuj ponownie' syncs now", async () => {
    mockSync.state = { status: "error" };
    await renderThemed(<DownloadScreen />);
    await fireEvent.press(screen.getByText("Spróbuj ponownie"));
    expect(mockRequestSync).toHaveBeenCalledWith("manual");
  });
  it("offline shows the actions too, and 'Wyloguj się' logs out", async () => {
    mockSync.offline = true;
    await renderThemed(<DownloadScreen />);
    await fireEvent.press(screen.getByText("Wyloguj się"));
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
