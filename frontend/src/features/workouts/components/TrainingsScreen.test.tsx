// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "../../../../../shared/parity/historyFilter.json";
import { KeptStateContext } from "@/hooks/useKeptState";
import { TrainingsScreen } from "./TrainingsScreen";

const data = vi.hoisted(() => ({ workouts: [] as unknown[], plans: [] as unknown[], goals: null as { week: number; goal: number }[] | null }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: data.workouts, plans: data.plans, isLoading: false }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { weeklyGoals: data.goals } }) }));

/** Names of the listed completed workouts (the workout in progress is outside the months). */
const cards = () => screen.queryAllByRole("region").flatMap((month) => within(month).getAllByText(/^(Push A|Nogi|Wolny)$/).map((el) => el.textContent));
const workouts = fixture.workouts.map((w) => ({ ...w, items: w.items.map((i) => ({ ...i, sets: [] })) }));

describe("TrainingsScreen: history filters (ADR 063)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(fixture.now));
    data.workouts = workouts;
    data.plans = [{ id: "planA", name: "Push / Pull" }];
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const openFilters = () => fireEvent.click(screen.getByRole("button", { name: /^Filtruj/ }));
  const panel = () => within(screen.getByRole("dialog"));
  const pick = (list: string, option: string) => {
    fireEvent.click(panel().getByRole("button", { name: new RegExp(`^${list}`) }));
    fireEvent.click(panel().getByRole("button", { name: option }));
  };

  it("no visible title (the switch names it); every filter sits in one window (ADR 063, 078)", () => {
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Historia" })).toBeTruthy();
    expect(cards()).toHaveLength(5);
    expect(screen.queryByLabelText("Szukaj treningu")).toBeNull();
    openFilters();
    fireEvent.click(panel().getByRole("button", { name: "Ten miesiąc" }));
    expect(cards()).toEqual(["Push A"]);
    fireEvent.click(panel().getByRole("button", { name: "Wszystko" }));
    fireEvent.change(panel().getByLabelText("Szukaj treningu"), { target: { value: "osiedl" } });
    expect(cards()).toEqual(["Nogi"]);
    fireEvent.click(panel().getByRole("button", { name: "Wyczyść" }));
    pick("Siłownia", "Zdrofit");
    expect(panel().getByRole("button", { name: /^Siłownia/ }).textContent).toBe("SiłowniaZdrofit");
    fireEvent.click(panel().getByRole("button", { name: "Pokaż 3 treningi" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cards()).toEqual(["Push A", "Push A", "Push A"]);
  });

  it("before the first workout: the week to fill and a start; without the button while one is in progress (ADR 141)", () => {
    data.workouts = [];
    const start = vi.fn();
    render(<TrainingsScreen onNewWorkout={start} onSelectWorkout={vi.fn()} />);
    fireEvent.click(within(screen.getByTestId("first-week")).getByRole("button", { name: "Zacznij pierwszy trening" }));
    expect(start).toHaveBeenCalledOnce();
    cleanup();
    data.workouts = [{ ...workouts[0]!, status: "DRAFT" }];
    render(<TrainingsScreen onNewWorkout={start} onSelectWorkout={vi.fn()} />);
    expect(within(screen.getByTestId("first-week")).queryByRole("button")).toBeNull();
  });

  it("a long history is drawn in parts: more weeks when the end comes near", () => {
    let near = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { near = () => cb([{ isIntersecting: true }]); }
      observe() {}
      disconnect() {}
    });
    data.workouts = Array.from({ length: 100 }, (_, i) => ({ ...workouts.find((w) => w.status === "COMPLETED")!, id: `w${i}`, workoutName: "Nogi", workoutDate: new Date(Date.parse(fixture.now) - i * 864e5).toISOString() }));
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    expect(cards().length).toBeGreaterThanOrEqual(60);
    expect(cards().length).toBeLessThan(70);
    act(() => near());
    expect(cards()).toHaveLength(100);
    expect(screen.queryByTestId("history-more")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("set filters are chips above the list; a tap removes one, 'Wyczyść' all", () => {
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    openFilters();
    pick("Plan", "Bez planu");
    pick("Ćwiczenie", "Przysiad");
    expect((panel().getByRole("button", { name: "Brak treningów" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(panel().getByRole("button", { name: "Zamknij" }));
    expect(screen.getByTestId("history-no-match")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtruj, ustawione: 2" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Usuń filtr: Bez planu" }));
    expect(cards()).toEqual(["Nogi"]);
    fireEvent.click(screen.getByRole("button", { name: "Usuń filtr: Przysiad" }));
    expect(cards()).toHaveLength(5);
    expect(screen.queryByRole("group", { name: "Ustawione filtry" })).toBeNull();
  });

  it("filters stay after a workout was open", () => {
    const store = new Map<string, unknown>();
    const list = () => render(<KeptStateContext.Provider value={store}><TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} /></KeptStateContext.Provider>);
    const first = list();
    openFilters();
    pick("Ćwiczenie", "Przysiad");
    first.unmount();
    list();
    expect(screen.getByRole("button", { name: "Filtruj, ustawione: 1" })).toBeTruthy();
    expect(cards()).toEqual(["Nogi"]);
  });

  it("a list is a second step: the arrow and Escape go back to the filters, 'Dowolne' clears it", () => {
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    openFilters();
    pick("Ćwiczenie", "Przysiad");
    fireEvent.click(panel().getByRole("button", { name: /^Ćwiczenie/ }));
    expect(screen.getByRole("dialog", { name: "Ćwiczenie" })).toBe(document.activeElement);
    fireEvent.click(panel().getByRole("button", { name: "Wróć" }));
    expect(screen.getByRole("dialog", { name: "Filtruj treningi" })).toBeTruthy();
    fireEvent.click(panel().getByRole("button", { name: /^Ćwiczenie/ }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog", { name: "Filtruj treningi" })).toBeTruthy();
    pick("Ćwiczenie", "Dowolne");
    expect(cards()).toHaveLength(5);
  });

  it("the gym row shows only with more than one gym", () => {
    data.workouts = workouts.filter((w) => w.gymId !== "g2");
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    openFilters();
    expect(panel().queryByRole("button", { name: /^Siłownia/ })).toBeNull();
    expect(panel().getByRole("button", { name: /^Plan/ })).toBeTruthy();
  });

  it("workouts are grouped by month, in the chosen order; a tap opens one (ADR 078)", () => {
    const open = vi.fn();
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={open} />);
    const months = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(months()).toEqual(["Grudzień 2026 · 1 trening", "Listopad 2026 · 1 trening", "Październik 2026 · 1 trening", "Czerwiec 2026 · 1 trening", "Grudzień 2025 · 1 trening"]);
    const row = within(screen.getByRole("region", { name: "Listopad 2026" })).getByRole("button");
    expect(row.textContent).toContain("10 wt");
    expect(row.textContent).toContain("1 ćwiczenie · 0 seriiSiłownia: Siłownia Osiedlowa");
    fireEvent.click(row);
    expect(open).toHaveBeenCalledWith("h2");
    fireEvent.click(screen.getByRole("button", { name: "Sortuj, teraz od najnowszych" }));
    expect(months()[0]).toBe("Grudzień 2025 · 1 trening");
  });

  it("a week shows its goal result and a workout its records; a filtered list has no results (ADR 093)", () => {
    data.goals = [{ week: 0, goal: 2 }];
    const day = (id: string, date: string, weight: string) => ({ ...workouts[0], id, workoutDate: `${date}T10:00:00.000Z`, items: [{ exerciseId: "bench", exercise: { name: "Ławka" }, sets: [{ weight, repetitions: 5 }] }] });
    data.workouts = [day("a", "2026-12-18", "65"), day("b", "2026-12-15", "60"), day("c", "2026-12-08", "60")];
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={vi.fn()} />);
    const weeks = () => screen.getAllByTestId("history-week").map((w) => within(w).getByRole("heading").parentElement!.textContent);
    expect(weeks()).toEqual(["Ten tydzień2 z 2, cel zrobiony", "7-13 grudnia1 z 2"]);
    expect(screen.getAllByTestId("workout-records").map((e) => e.textContent)).toEqual(["Rekord: Ławka"]);
    openFilters();
    fireEvent.click(panel().getByRole("button", { name: "Ten miesiąc" }));
    expect(weeks()).toEqual(["Ten tydzień", "7-13 grudnia"]);
    data.goals = null;
  });

  it("the workout in progress is one line that goes back to it", () => {
    const open = vi.fn();
    render(<TrainingsScreen onNewWorkout={vi.fn()} onSelectWorkout={open} />);
    fireEvent.click(screen.getByRole("button", { name: /w toku ?, 0 serii/ }));
    expect(open).toHaveBeenCalledWith("h6");
  });
});
