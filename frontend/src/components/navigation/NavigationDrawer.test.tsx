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

describe("gestures (#459)", () => {
  const touch = (clientX: number) => ({ touches: [{ clientX }] });
  const parts = (isOpen: boolean, onClose?: () => void) => {
    const { container } = render(<NavigationDrawer {...props(isOpen, onClose)} />);
    const panel = container.querySelector('[role="dialog"]') as HTMLElement;
    return { container, panel, backdrop: panel.previousElementSibling as HTMLElement };
  };

  it("while closed, nothing at the left edge takes the touch: it belongs to the system's back", () => {
    const { container, panel } = parts(false);
    for (const el of Array.from(container.children) as HTMLElement[]) {
      if (el !== panel) expect(el.style.pointerEvents).toBe("none");
      fireEvent.touchStart(el, touch(8));
      fireEvent.touchMove(el, touch(200));
      expect(panel.style.transform).toBe("translateX(-100%)");
    }
    cleanup();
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
