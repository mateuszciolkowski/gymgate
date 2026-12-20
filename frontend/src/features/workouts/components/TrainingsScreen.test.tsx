// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { saveWeightTracking } from "@/utils/progressionStore";
import { TrainingsScreen } from "./TrainingsScreen";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { weeklyGoals: null, bodyWeights: auth.bodyWeights }, saveBodyWeight: auth.save }),
}));
const data = vi.hoisted(() => ({ workouts: [], plans: [] as unknown[], isLoading: false, createWorkout: vi.fn(), duplicatePlan: vi.fn() }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));

const tile = () => screen.getByTestId("summary-stat-bodyWeight");

describe("TrainingsScreen: Waga tile (ADR 038, 053)", () => {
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
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(screen.getAllByTestId(/^summary-stat-/).map((el) => el.dataset.testid)).toEqual([
      "summary-stat-weekThisGoal",
      "summary-stat-weekStreak",
      "summary-stat-bodyWeight",
    ]);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
    expect(screen.queryByText("Ten rok")).toBeNull();
    expect(screen.queryByText("Historia")).toBeNull();
  });

  it("no weight yet: Dodaj / dzisiejszą wagę", () => {
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(tile().textContent).toBe("Waga+Dodajdzisiejszą wagę");
  });

  it("weight logged today: the kg and dziś", () => {
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(tile().textContent).toBe("Waga+82,4 kgdziś");
  });

  it("older weight: the last kg and its day", () => {
    auth.bodyWeights = [{ date: "2026-12-01", kg: 83 }, { date: "2026-12-17", kg: 82.4 }];
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(tile().textContent).toBe("Waga+82,4 kgostatnio 17 gru");
  });

  it("tapping the tile opens the entry prefilled with the last weight and saves today's kg", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    fireEvent.click(tile());
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByLabelText("Waga w kg") as HTMLInputElement).value).toBe("82,4");
    fireEvent.change(dialog.getByLabelText("Waga w kg"), { target: { value: "82,1" } });
    fireEvent.click(dialog.getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.1 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("tracking off: no Waga tile, three picked stats, the picker has no Waga", () => {
    saveWeightTracking(false);
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeTruthy();
    expect(screen.queryByText("Waga ciała")).toBeNull();
  });

  it("tracking on: Waga stays third, the picker picks the other two", () => {
    render(<TrainingsScreen onSelectWorkout={vi.fn()} />);
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeTruthy();
    expect(screen.queryByText("Waga ciała")).toBeNull();
  });
});

describe("TrainingsScreen: starter plan runs on the user's own copy (#402, ADR 058)", () => {
  afterEach(() => {
    cleanup();
    data.plans = [];
  });
  const builtIn = { id: "b1", name: "FBW Mężczyzna - Trening A", shortName: "FBW A", creatorUserId: null, isPublic: true, isFavorite: false, items: [], createdAt: "", updatedAt: "" };

  it("'Rozpocznij' copies the built-in plan under its name and starts the workout on the copy", async () => {
    data.plans = [builtIn];
    data.duplicatePlan.mockResolvedValue({ ...builtIn, id: "copy", creatorUserId: "u1", isPublic: false });
    data.createWorkout.mockResolvedValue({ id: "w1" });
    const onSelectWorkout = vi.fn();
    render(<TrainingsScreen onSelectWorkout={onSelectWorkout} />);
    fireEvent.click(screen.getByRole("button", { name: "Mężczyzna" }));
    fireEvent.click(screen.getByRole("button", { name: "Rozpocznij" }));
    await vi.waitFor(() => expect(onSelectWorkout).toHaveBeenCalledWith("w1"));
    expect(data.duplicatePlan).toHaveBeenCalledWith("b1", "FBW Mężczyzna - Trening A");
    expect(data.createWorkout).toHaveBeenCalledWith(expect.objectContaining({ workoutPlanId: "copy" }));
  });
});
