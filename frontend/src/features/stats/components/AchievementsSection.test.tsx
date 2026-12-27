// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { saveWeightTracking } from "@/utils/progressionStore";
import { AchievementsSection } from "./AchievementsSection";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", weeklyGoals: null, bodyWeights: auth.bodyWeights }, saveBodyWeight: auth.save }),
}));

const renderSection = () => render(<AchievementsSection workouts={[]} />);
const tile = () => screen.getByTestId("summary-stat-bodyWeight");

describe("AchievementsSection: Waga tile (ADR 038, 053, 112)", () => {
  beforeEach(() => {
    saveWeightTracking(true);
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date(2026, 11, 18, 10));
    auth.save.mockReset().mockResolvedValue(undefined);
    auth.bodyWeights = null;
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  it("is the third tile; the separate button and the yearly tile are gone", () => {
    renderSection();
    expect(screen.getAllByTestId(/^summary-stat-/).map((el) => el.dataset.testid)).toEqual([
      "summary-stat-weekThisGoal",
      "summary-stat-recordsThisMonth",
      "summary-stat-bodyWeight",
    ]);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
    expect(screen.queryByText("Ten rok")).toBeNull();
    expect(screen.queryByText("Historia")).toBeNull();
  });

  it("no weight yet: Dodaj / dzisiejszą wagę", () => {
    renderSection();
    expect(tile().textContent).toBe("+WagaDodajdzisiejszą wagę");
  });

  it("weight logged today: the kg and dziś", () => {
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    renderSection();
    expect(tile().textContent).toBe("+Waga82,4 kgdziś");
  });

  it("older weight: the last kg and its day", () => {
    auth.bodyWeights = [{ date: "2026-12-01", kg: 83 }, { date: "2026-12-17", kg: 82.4 }];
    renderSection();
    expect(tile().textContent).toBe("+Waga82,4 kgostatnio 17 gru");
  });

  it("tapping the tile opens the entry prefilled with the last weight and saves today's kg", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderSection();
    fireEvent.click(tile());
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByLabelText("Waga w kg") as HTMLInputElement).value).toBe("82,4");
    fireEvent.change(dialog.getByLabelText("Waga w kg"), { target: { value: "82,1" } });
    fireEvent.click(dialog.getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.1 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the same weight as last time can be saved for today (the weight holds)", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderSection();
    fireEvent.click(tile());
    fireEvent.click(within(screen.getByRole("dialog")).getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.4 });
  });

  it("tracking off: no Waga tile by default, three picked stats, Waga is an optional pick (ADR 061)", () => {
    saveWeightTracking(false);
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderSection();
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeTruthy();
    expect(screen.getByText("Waga ciała")).toBeTruthy();
  });

  it("tracking on: Waga stays third, the picker picks the other two", () => {
    renderSection();
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeTruthy();
    expect(screen.queryByText("Waga ciała")).toBeNull();
  });

  it("no entry today: no extra button, the Waga tile is highlighted and opens the entry; not once logged (ADR 061)", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderSection();
    expect(screen.getAllByRole("button", { name: /Waga/ })).toEqual([tile()]);
    expect(tile().dataset.due).toBe("true");
    fireEvent.click(tile());
    expect(screen.getByRole("dialog")).toBeTruthy();
    cleanup();
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    renderSection();
    expect(tile().dataset.due).toBeUndefined();
  });
});
