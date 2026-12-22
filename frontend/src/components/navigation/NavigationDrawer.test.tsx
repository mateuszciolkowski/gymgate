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
  onOpen: () => {},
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
