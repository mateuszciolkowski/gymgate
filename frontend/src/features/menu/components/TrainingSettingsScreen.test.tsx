// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MenuScreen } from "./MenuScreen";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "jan@x.pl" }, logout: vi.fn() }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ resetLocalCache: vi.fn(), workouts: [] }), CacheResetRefusedError: class extends Error {} }));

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

describe("Settings: Eksportuj treningi (CSV) (#210)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("downloads a .csv named with today's date, with a BOM for Excel", async () => {
    let blob: Blob | null = null;
    Object.assign(URL, { createObjectURL: (b: Blob) => ((blob = b), "blob:x"), revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toMatch(/^gymgate-treningi-\d{4}-\d{2}-\d{2}\.csv$/);
    });
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} />);
    fireEvent.click(screen.getByText("Eksportuj treningi (CSV)"));
    expect(click).toHaveBeenCalled();
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob as unknown as Blob);
    });
    // FileReader drops the BOM while decoding; the blob is one byte group longer than the text for it.
    expect((blob as unknown as Blob).size).toBe(new TextEncoder().encode("\uFEFF" + text).length);
    expect(text).toBe("Data;Trening;Ćwiczenie;Seria;Ciężar (kg);Powtórzenia;Notatki ćwiczenia;Notatki treningu\r\n");
  });
});

