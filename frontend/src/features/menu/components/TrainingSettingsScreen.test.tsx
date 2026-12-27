// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MenuScreen } from "./MenuScreen";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { BODY } from "@/components/muscles/bodyPaths";

const account = vi.hoisted(() => ({ weeklyGoals: null as Array<{ week: number; goal: number }> | null, bodyWeights: null as Array<{ date: string; kg: number }> | null, request: vi.fn(), refresh: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "jan@x.pl", weeklyGoals: account.weeklyGoals, bodyWeights: account.bodyWeights }, logout: vi.fn(), refreshUser: account.refresh }),
}));
vi.mock("@/utils/account", () => ({ accountRequest: account.request }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ resetLocalCache: vi.fn(), workouts: [], exercises: [] }), CacheResetRefusedError: class extends Error {} }));

describe("Settings → Trening: suggestions switch (#138)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const renderMenu = () => render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);

  it("is off by default and hides the settings row", () => {
    renderMenu();
    expect(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }).getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Zasady podpowiedzi")).toBeNull();
  });

  it("switching on shows the settings row and persists", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }));
    expect(screen.getByText("Zasady podpowiedzi")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("progression") as string).enabled).toBe(true);
  });

  it("'Doliczaj moją wagę' shows with suggestions and weight tracking on, is on by default and saves off (ADR 039, 053)", () => {
    localStorage.setItem("gymgate-weight-button", "1");
    renderMenu();
    expect(screen.queryByRole("switch", { name: "Doliczaj moją wagę" })).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }));
    const toggle = screen.getByRole("switch", { name: "Doliczaj moją wagę" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(JSON.parse(localStorage.getItem("progression") as string)).toMatchObject({ enabled: true, useBodyWeight: false });
  });
});

describe("Settings → Trening: Zapisywanie wagi (ADR 053)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    account.bodyWeights = null;
  });

  it("is off by default; switching on is kept on the device and shows the weight log row", () => {
    const onOpenBodyWeight = vi.fn();
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={onOpenBodyWeight} />);
    const toggle = screen.getByRole("switch", { name: "Zapisywanie wagi" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Twoja waga")).toBeNull();
    fireEvent.click(toggle);
    expect(localStorage.getItem("gymgate-weight-button")).toBe("1");
    fireEvent.click(screen.getByText("Twoja waga"));
    expect(onOpenBodyWeight).toHaveBeenCalled();
  });

  it("is on when the account already has a logged weight and nothing was chosen here", () => {
    account.bodyWeights = [{ date: "2026-12-01", kg: 80 }];
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByRole("switch", { name: "Zapisywanie wagi" }).getAttribute("aria-checked")).toBe("true");
  });

  it("without tracking the suggestions do not offer the body weight switch", () => {
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }));
    expect(screen.queryByRole("switch", { name: "Doliczaj moją wagę" })).toBeNull();
  });
});

describe("Settings → Trening: sections (ADR 054)", () => {
  afterEach(cleanup);

  it("groups the settings under Podpowiedzi, Przerwa, Cel i waga, Jednostki, Pozostałe", () => {
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Podpowiedzi", "Przerwa", "Cel i waga", "Jednostki", "Pozostałe"]);
    expect(within(screen.getByRole("region", { name: "Przerwa" })).getByRole("switch", { name: "Odliczanie przerwy" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Cel i waga" })).getByRole("switch", { name: "Zapisywanie wagi" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Pozostałe" })).getByText("Domyślna siłownia")).toBeTruthy();
  });
});

describe("Settings → Trening: weekly goal (#222)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to 1; picking 3 saves it on the account with the goal of earlier weeks (ADR 022)", async () => {
    account.weeklyGoals = null;
    const { unmount } = render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByText("1 trening w tygodniu")).toBeTruthy();
    fireEvent.click(screen.getByText("Cel tygodniowy"));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    await vi.waitFor(() => expect(account.refresh).toHaveBeenCalled());
    expect(account.request).toHaveBeenCalledWith("/me", "PATCH", { weeklyGoals: [{ week: 0, goal: 1 }, { week: expect.any(Number), goal: 3 }] });
    unmount();
    account.weeklyGoals = [{ week: 0, goal: 1 }, { week: 2900, goal: 3 }];
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByText("3 treningi w tygodniu")).toBeTruthy();
  });
});

describe("Settings groups the training preferences under Trening", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("the main list shows one Trening row that opens the sub-screen, not the preferences themselves", () => {
    const onOpenTraining = vi.fn();
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={onOpenTraining} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={vi.fn()} onRunTour={vi.fn()} />);
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByText("Cel tygodniowy")).toBeNull();
    expect(screen.queryByText("Przyciski − i +")).toBeNull();
    fireEvent.click(screen.getByText("Trening"));
    expect(onOpenTraining).toHaveBeenCalled();
  });

  it("the sub-screen lists the switch, weekly goal and weight step, and Wróć goes back", () => {
    const onBack = vi.fn();
    render(<TrainingSettingsScreen onBack={onBack} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" })).toBeTruthy();
    expect(screen.getByText("Cel tygodniowy")).toBeTruthy();
    expect(screen.getByText("Przyciski − i +")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("Settings: Pobierz treningi (#210)", () => {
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
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={vi.fn()} onRunTour={vi.fn()} />);
    fireEvent.click(screen.getByText("Pobierz treningi"));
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


describe("Settings → Trening: body drawing of the muscle map (#147)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to male; picking Kobieta saves it and the map, opened by its small button, draws a woman", () => {
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByText("Mężczyzna")).toBeTruthy();
    fireEvent.click(screen.getByText("Sylwetka na mapie mięśni"));
    fireEvent.click(screen.getByRole("button", { name: "Kobieta" }));
    expect(screen.getByText("Kobieta")).toBeTruthy();
    expect(localStorage.getItem("gymgate-body-gender")).toBe("female");
    cleanup();

    const { container } = render(<MuscleMapToggle load={{ groups: [{ value: "CHEST", label: "Klatka piersiowa", sets: 3 }], parts: { chest: 3 } }} />);
    expect(screen.queryByTestId("muscle-map")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Partie mięśni/ }));
    expect(screen.getByTestId("muscle-map")).toBeTruthy();
    expect(container.querySelector("svg[viewBox]:not([width='13']):not([width='12'])")?.getAttribute("viewBox")).toBe(BODY.female.front.viewBox);
  });
});

describe("Settings → Trening: rest timer (#339)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("is off by default; switching on shows the length (90 s), chosen from 60/90/120/180 and kept on the device", () => {
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    const toggle = screen.getByRole("switch", { name: "Odliczanie przerwy" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Czas przerwy")).toBeNull();
    fireEvent.click(toggle);
    expect(localStorage.getItem("gymgate-rest-timer")).toBe("1");
    fireEvent.click(screen.getByText("Czas przerwy"));
    expect(screen.getAllByRole("button", { pressed: true })[0].textContent).toBe("90 s");
    fireEvent.click(screen.getByText("180 s"));
    expect(localStorage.getItem("gymgate-rest-seconds")).toBe("180");
    expect(screen.getByText("180 s")).toBeTruthy();
  });

  it("switching off is kept on the device and hides the length row", () => {
    localStorage.setItem("gymgate-rest-timer", "1");
    render(<TrainingSettingsScreen onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Odliczanie przerwy" }));
    expect(localStorage.getItem("gymgate-rest-timer")).toBe("0");
    expect(screen.queryByText("Czas przerwy")).toBeNull();
  });
});
