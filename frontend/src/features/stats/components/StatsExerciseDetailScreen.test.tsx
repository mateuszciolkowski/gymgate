// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StatsExerciseDetailScreen } from "./StatsExerciseDetailScreen";

const set = (weight: string, repetitions: number, setNumber: number) => ({ weight, repetitions, setNumber });
const workout = (id: string, workoutDate: string, status: string, sets: ReturnType<typeof set>[]) => ({
  id, status, workoutDate, createdAt: workoutDate, items: [{ exerciseId: "ex1", sets }],
});
const workouts = [
  workout("w1", "2026-03-01T12:00:00.000Z", "COMPLETED", [set("100", 5, 1), set("80", 10, 2)]),
  workout("w2", "2026-03-08T12:00:00.000Z", "COMPLETED", [set("60", 12, 1)]),
  workout("w3", "2026-03-09T12:00:00.000Z", "DRAFT", [set("200", 10, 1)]),
];

vi.mock("@/contexts/data", () => ({
  useData: () => ({ workouts }),
  useStatsData: () => ({
    stats: [{ exerciseId: "ex1", maxWeight: "100", maxWeightReps: 5, totalWorkouts: 2, lastWeight: "60", lastReps: 12, exercise: { name: "Wyciskanie" } }],
    getExerciseProgression: () => Promise.resolve({ exerciseId: "ex1", metric: "maxSetWeight", points: [] }),
  }),
}));

describe("StatsExerciseDetailScreen", () => {
  it("shows the best estimated 1RM tile (draft ignored)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Szac. 1RM")).toBeTruthy();
    expect(screen.getByText("116.7 kg")).toBeTruthy();
  });

  it("switches the chart metric and its headline value", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Ciężar podnoszony w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("60.0 kg");
    fireEvent.click(screen.getByRole("button", { name: "1RM" }));
    expect(screen.getByText("Szac. 1RM w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("84.0 kg");
    fireEvent.click(screen.getByRole("button", { name: "Objętość" }));
    expect(screen.getByText("Objętość w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("720.0 kg");
  });

  describe("chart range and zoom (#124)", () => {
    afterEach(() => vi.useRealTimers());

    it("filters the chart by range and says when the range is empty", () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-04-05T12:00:00.000Z"));
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getAllByTestId("chart-date")).toHaveLength(4); // "Wszystko": two sessions, four date ticks
      fireEvent.click(screen.getByRole("button", { name: "1M" }));
      expect(screen.getAllByTestId("chart-date")).toHaveLength(1); // only 8 Mar is within 30 days
      vi.setSystemTime(new Date("2026-06-01T12:00:00.000Z"));
      fireEvent.click(screen.getByRole("button", { name: "3M" }));
      fireEvent.click(screen.getByRole("button", { name: "1M" }));
      expect(screen.getByText("Brak sesji w wybranym okresie")).toBeTruthy();
    });

    it("opens an enlarged chart with point values on tap", () => {
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Powiększ wykres: Ciężar podnoszony w czasie" }));
      expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(2);
      expect(screen.getAllByText("100").length).toBeGreaterThan(0); // value label of the first session
    });
  });
});
