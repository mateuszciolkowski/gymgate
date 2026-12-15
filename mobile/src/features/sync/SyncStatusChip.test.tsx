import { screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { SyncStatusChip } from "./SyncStatusChip";

describe("SyncStatusChip", () => {
  it("shows 'Zsynchronizowano' when nothing waits", async () => {
    await renderThemed(<SyncStatusChip pending={0} online />);
    expect(screen.getByText("Zsynchronizowano")).toBeTruthy();
  });

  it("shows the pending count with the Polish plural", async () => {
    await renderThemed(<SyncStatusChip pending={3} online />);
    expect(screen.getByText("3 zmiany czekają")).toBeTruthy();
  });

  it("shows 'Offline' and is a polite live region", async () => {
    await renderThemed(<SyncStatusChip pending={0} online={false} />);
    expect(screen.getByText("Offline")).toBeTruthy();
    const chip = screen.getByTestId("sync-status-chip");
    expect(chip.props.accessibilityLiveRegion).toBe("polite");
    expect(chip.props.accessibilityLabel).toBe("Stan synchronizacji: Offline");
  });
});
