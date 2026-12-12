// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MenuScreen } from "./MenuScreen";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "jan@x.pl" }, logout: vi.fn() }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ resetLocalCache: vi.fn() }), CacheResetRefusedError: class extends Error {} }));

describe("Settings → Trening: suggestions switch (#138)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const renderMenu = () => render(<TrainingSettingsScreen onBack={vi.fn()} />);

  it("is off by default and hides the settings row", () => {
    renderMenu();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Ustawienia sugestii")).toBeNull();
  });

  it("switching on shows the settings row and persists", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByText("Ustawienia sugestii")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("progression") as string).enabled).toBe(true);
  });
});

describe("Settings → Trening: weekly goal (#222)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to 1, and picking 3 saves it and updates the row", () => {
    render(<TrainingSettingsScreen onBack={vi.fn()} />);
    expect(screen.getByText("1 trening w tygodniu")).toBeTruthy();
    fireEvent.click(screen.getByText("Cel tygodniowy"));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    expect(screen.getByText("3 treningi w tygodniu")).toBeTruthy();
    expect(localStorage.getItem("gymgate-weekly-goal")).toBe("3");
  });
});

describe("Settings groups the training preferences under Trening", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("the main list shows one Trening row that opens the sub-screen, not the preferences themselves", () => {
    const onOpenTraining = vi.fn();
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={onOpenTraining} />);
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByText("Cel tygodniowy")).toBeNull();
    expect(screen.queryByText("Krok ciężaru")).toBeNull();
    fireEvent.click(screen.getByText("Trening"));
    expect(onOpenTraining).toHaveBeenCalled();
  });

  it("the sub-screen lists the switch, weekly goal and weight step, and Wróć goes back", () => {
    const onBack = vi.fn();
    render(<TrainingSettingsScreen onBack={onBack} />);
    expect(screen.getByRole("switch")).toBeTruthy();
    expect(screen.getByText("Cel tygodniowy")).toBeTruthy();
    expect(screen.getByText("Krok ciężaru")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(onBack).toHaveBeenCalled();
  });
});
