// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SyncStatusChip } from "./SyncStatusChip";

afterEach(cleanup);

describe("SyncStatusChip", () => {
  it("shows 'Zsynchronizowano' when nothing waits", () => {
    render(<SyncStatusChip pending={0} online />);
    expect(screen.getByRole("status").textContent).toBe("Zsynchronizowano");
  });

  it("shows the pending count with the Polish plural", () => {
    render(<SyncStatusChip pending={5} online />);
    expect(screen.getByRole("status").textContent).toBe("5 zmian czeka");
  });

  it("shows 'Offline' in a polite live region", () => {
    render(<SyncStatusChip pending={0} online={false} />);
    const chip = screen.getByRole("status");
    expect(chip.textContent).toBe("Offline");
    expect(chip.getAttribute("aria-live")).toBe("polite");
  });

  it("holds the ☰ button that opens the drawer on main screens only (#141)", () => {
    const open = vi.fn();
    render(<SyncStatusChip pending={0} online onOpenMenu={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Otwórz menu" }));
    expect(open).toHaveBeenCalled();
    cleanup();
    render(<SyncStatusChip pending={0} online />);
    expect(screen.queryByRole("button", { name: "Otwórz menu" })).toBeNull();
  });
});
