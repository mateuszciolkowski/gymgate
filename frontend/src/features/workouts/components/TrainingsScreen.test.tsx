// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "../../../../../shared/parity/historyFilter.json";
import { TrainingsScreen } from "./TrainingsScreen";

const data = vi.hoisted(() => ({ workouts: [] as unknown[], plans: [] as unknown[] }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: data.workouts, plans: data.plans, isLoading: false }) }));

const cards = () => screen.queryAllByText(/^(Push A|Nogi|Wolny)$/, { selector: "span" }).map((el) => el.textContent);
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

  it("no visible title (the switch names it); everything sits behind Filtruj: search, period, plan, exercise (ADR 063)", () => {
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Historia" })).toBeTruthy();
    expect(cards()).toHaveLength(5);
    expect(screen.queryByLabelText("Szukaj treningu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    const panel = () => within(screen.getByTestId("history-filter-panel"));
    fireEvent.click(panel().getByRole("button", { name: "Ten miesiąc" }));
    expect(cards()).toEqual(["Push A"]);
    expect(screen.getByRole("button", { name: "Filtruj · 1" })).toBeTruthy();
    fireEvent.click(panel().getByRole("button", { name: "Wszystko" }));
    fireEvent.change(screen.getByLabelText("Szukaj treningu"), { target: { value: "osiedl" } });
    expect(cards()).toEqual(["Nogi"]);
    fireEvent.change(screen.getByLabelText("Szukaj treningu"), { target: { value: "" } });
    fireEvent.click(panel().getByRole("button", { name: "Bez planu" }));
    expect(cards()).toEqual(["Wolny"]);
    fireEvent.click(panel().getByRole("button", { name: "Przysiad" }));
    expect(screen.getByTestId("history-no-match")).toBeTruthy();
    fireEvent.click(within(screen.getByTestId("history-no-match")).getByText("Wyczyść filtry"));
    expect(cards()).toHaveLength(5);
  });

  it("the gym group shows only with more than one gym", () => {
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    const panel = within(screen.getByTestId("history-filter-panel"));
    expect(panel.getByText("Siłownia")).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: "Zdrofit" }));
    expect(cards()).toEqual(["Push A", "Push A", "Push A"]);
  });
});
