// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MenuScreen } from "./MenuScreen";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { BODY } from "@/components/muscles/bodyPaths";
import { signalEnd } from "@/utils/endSignal";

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

  const renderMenu = () => render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);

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
    render(<TrainingSettingsScreen part="goal" onBack={vi.fn()} onOpenBodyWeight={onOpenBodyWeight} />);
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
    render(<TrainingSettingsScreen part="goal" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByRole("switch", { name: "Zapisywanie wagi" }).getAttribute("aria-checked")).toBe("true");
  });

  it("without tracking the suggestions do not offer the body weight switch", () => {
    render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }));
    expect(screen.queryByRole("switch", { name: "Doliczaj moją wagę" })).toBeNull();
  });
});

describe("Settings → Trening: three short screens (ADR 139)", () => {
  afterEach(cleanup);
  const open = (part: "hints" | "goal" | "gym") => {
    cleanup();
    const onBack = vi.fn();
    render(<TrainingSettingsScreen part={part} onBack={onBack} onOpenBodyWeight={vi.fn()} />);
    return onBack;
  };

  it("each holds its own settings and nothing else; Wróć goes back", () => {
    const onBack = open("hints");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Podpowiedzi i przerwa");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Podpowiedzi", "Przerwa", "Gdy czas się skończy"]);
    expect(within(screen.getByRole("region", { name: "Przerwa" })).getByRole("switch", { name: "Odliczanie przerwy" })).toBeTruthy();
    expect(screen.queryByText("Cel tygodniowy")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(onBack).toHaveBeenCalled();
    open("goal");
    for (const label of ["Cel tygodniowy", "Zapisywanie wagi", "Sylwetka na mapie mięśni"]) expect(screen.getByText(label)).toBeTruthy();
    open("gym");
    for (const label of ["Domyślna siłownia", "Przyciski − i +", "Jednostka w statystykach"]) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText("Cel tygodniowy")).toBeNull();
  });
});

describe("Settings: vibration at the end of a countdown (#639)", () => {
  const vibrate = vi.fn();
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vibrate.mockReset();
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("is off until switched on, and switching on shows how it feels", () => {
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    signalEnd();
    expect(vibrate).not.toHaveBeenCalled();
    render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Wibracja na koniec" }));
    expect(vibrate).toHaveBeenCalledTimes(1);
    signalEnd();
    expect(vibrate).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("switch", { name: "Wibracja na koniec" }));
    signalEnd();
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it("a browser that cannot vibrate, like Safari on iPhone, shows nothing about it", () => {
    render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.queryByText(/wibracj/i)).toBeNull();
    expect(screen.getByRole("switch", { name: "Dźwięk na koniec" })).toBeTruthy();
  });
});

describe("Settings → Trening: weekly goal (#222)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to 1; picking 3 saves it on the account with the goal of earlier weeks (ADR 022)", async () => {
    account.weeklyGoals = null;
    const { unmount } = render(<TrainingSettingsScreen part="goal" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByText("1 trening w tygodniu")).toBeTruthy();
    fireEvent.click(screen.getByText("Cel tygodniowy"));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    await vi.waitFor(() => expect(account.refresh).toHaveBeenCalled());
    expect(account.request).toHaveBeenCalledWith("/me", "PATCH", { weeklyGoals: [{ week: 0, goal: 1 }, { week: expect.any(Number), goal: 3 }] });
    unmount();
    account.weeklyGoals = [{ week: 0, goal: 1 }, { week: 2900, goal: 3 }];
    render(<TrainingSettingsScreen part="goal" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByText("3 treningi w tygodniu")).toBeTruthy();
  });
});

describe("Settings: the main list", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("three rows say what is set now and open their screens", () => {
    localStorage.setItem("gymgate-rest-timer", "1");
    account.weeklyGoals = [{ week: 0, goal: 3 }];
    const onOpenTraining = vi.fn();
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={onOpenTraining} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={vi.fn()} />);
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByText("Podpowiedzi wyłączone, przerwa 90 s")).toBeTruthy();
    expect(screen.getByText("3 treningi w tygodniu")).toBeTruthy();
    for (const label of ["Podpowiedzi i przerwa", "Cel i waga", "Siłownia i jednostki"]) fireEvent.click(screen.getByText(label));
    expect(onOpenTraining.mock.calls).toEqual([["hints"], ["goal"], ["gym"]]);
    account.weeklyGoals = null;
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
    render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={vi.fn()} />);
    fireEvent.click(screen.getByText("Pobierz treningi"));
    expect(click).toHaveBeenCalled();
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob as unknown as Blob);
    });
    // FileReader drops the BOM while decoding; the blob is one byte group longer than the text for it.
    expect((blob as unknown as Blob).size).toBe(new TextEncoder().encode("\uFEFF" + text).length);
    expect(text).toBe("Data;Trening;Ćwiczenie;Seria;Ciężar (kg);Powtórzenia;Notatki ćwiczenia;Notatki treningu;Czas (s)\r\n");
  });
});


describe("Settings → Trening: body drawing of the muscle map (#147)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to male; picking Kobieta saves it and the map, opened by its small button, draws a woman", () => {
    render(<TrainingSettingsScreen part="goal" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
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
    render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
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
    render(<TrainingSettingsScreen part="hints" onBack={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Odliczanie przerwy" }));
    expect(localStorage.getItem("gymgate-rest-timer")).toBe("0");
    expect(screen.queryByText("Czas przerwy")).toBeNull();
  });
});
