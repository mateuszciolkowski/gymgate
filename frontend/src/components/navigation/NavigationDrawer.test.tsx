// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "j@k.pl" }, logout: vi.fn() }),
}));
vi.mock("@/features/feedback", () => ({
  FeedbackModal: () => null,
  useShake: () => {},
}));

const api = vi.hoisted(() => vi.fn(async () => ({ coach: null, isCoach: false, notices: [] as unknown[] })));
vi.mock("@/utils/account", () => ({ apiRequest: api }));

import { NavigationDrawer } from "./NavigationDrawer";

const props = (isOpen: boolean, onClose = () => {}) => ({
  isOpen,
  onOpen: () => {},
  onClose,
  activeTab: "trainings" as const,
  onNavigate: () => {},
  theme: "dark" as never,
  setTheme: () => {},
});

describe("NavigationDrawer a11y (#175)", () => {
  it("is inert and hidden from the accessibility tree while closed", () => {
    const { container } = render(<NavigationDrawer {...props(false)} />);
    const panel = container.querySelector('[role="dialog"]') as HTMLElement;
    expect(panel.hasAttribute("inert")).toBe(true);
    expect(panel.getAttribute("aria-hidden")).toBe("true");
    cleanup();
  });

  it("is reachable when open and closes on Escape", () => {
    const onClose = vi.fn();
    render(<NavigationDrawer {...props(true, onClose)} />);
    expect(screen.getByRole("dialog", { name: "Menu nawigacyjne" }).hasAttribute("inert")).toBe(false);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    cleanup();
  });
});

describe("Podopieczni in the menu (ADR 074)", () => {
  it("shows only to somebody with a trainee or a valid invitation", async () => {
    render(<NavigationDrawer {...props(true)} />);
    expect(screen.queryByText("Podopieczni")).toBeNull();
    cleanup();
    api.mockResolvedValue({ coach: null, isCoach: true, notices: [] });
    render(<NavigationDrawer {...props(true)} />);
    expect(await screen.findByText("Podopieczni")).toBeTruthy();
    cleanup();
  });
});

describe("gestures (#459, #468)", () => {
  const touch = (clientX: number) => ({ touches: [{ clientX }] });
  const parts = (isOpen: boolean, onClose?: () => void) => {
    const { container } = render(<NavigationDrawer {...props(isOpen, onClose)} />);
    const panel = container.querySelector('[role="dialog"]') as HTMLElement;
    return { container, panel, backdrop: panel.previousElementSibling as HTMLElement };
  };

  const edgeSwipe = (end: "touchend" | "touchcancel", to: number) => {
    const onOpen = vi.fn();
    const { container } = render(<NavigationDrawer {...props(false)} onOpen={onOpen} />);
    const edge = screen.getByTestId("drawer-edge");
    const panel = container.querySelector('[role="dialog"]') as HTMLElement;
    // fireEvent returns false when the touch was prevented: iOS then does not start its own "back".
    const prevented = !fireEvent.touchStart(edge, touch(8));
    fireEvent.touchMove(edge, touch(to));
    const during = panel.style.transform;
    fireEvent(edge, new Event(end, { bubbles: true }));
    const after = panel.style.transform;
    cleanup();
    return { onOpen, prevented, during, after };
  };

  it("a swipe from the left edge pulls the menu out and opens it; the system's back does not start (#468)", () => {
    const r = edgeSwipe("touchend", 208);
    expect(r).toMatchObject({ prevented: true, during: "translateX(calc(-100% + 200px))" });
    expect(r.onOpen).toHaveBeenCalledTimes(1);
  });

  it("a short swipe, or one taken over by the system, puts it back", () => {
    for (const r of [edgeSwipe("touchend", 60), edgeSwipe("touchcancel", 208)]) {
      expect(r.onOpen).not.toHaveBeenCalled();
      expect(r.after).toBe("translateX(-100%)");
    }
  });

  it("a swipe to the left over the backdrop closes it", () => {
    const onClose = vi.fn();
    const { panel, backdrop } = parts(true, onClose);
    fireEvent.touchStart(backdrop, touch(380));
    fireEvent.touchMove(backdrop, touch(260));
    expect(panel.style.transform).toBe("translateX(-120px)");
    fireEvent.touchEnd(backdrop, { touches: [] });
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it("a touch taken over by the system leaves it fully open, not halfway", () => {
    const onClose = vi.fn();
    const { panel, backdrop } = parts(true, onClose);
    fireEvent.touchStart(backdrop, touch(380));
    fireEvent.touchMove(backdrop, touch(260));
    fireEvent.touchCancel(backdrop, { touches: [] });
    expect(panel.style.transform).toBe("translateX(-0px)");
    expect(onClose).not.toHaveBeenCalled();
    cleanup();
  });
});
