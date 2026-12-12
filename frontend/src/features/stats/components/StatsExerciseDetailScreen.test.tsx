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

// jsdom has no PointerEvent; testing-library would then dispatch a plain Event without coordinates.
if (!("PointerEvent" in window)) {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "";
    }
  }
  Object.defineProperty(window, "PointerEvent", { value: PointerEventPolyfill, configurable: true });
}

describe("StatsExerciseDetailScreen", () => {
  it("shows the best estimated 1RM tile (draft ignored)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Szac. 1RM")).toBeTruthy();
    expect(screen.getByText("116,7 kg")).toBeTruthy();
  });

  it("shows the trend tiles: 1RM change, sessions since the record, frequency and last session", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T12:00:00.000Z"));
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByTestId("insight-change4w").textContent).toContain("—");
    expect(screen.getByTestId("insight-change12w").textContent).toContain("—");
    expect(screen.getByTestId("insight-since-record").textContent).toContain("1 sesja");
    expect(screen.getByTestId("insight-per-week").textContent).toContain("0,5× / tydz.");
    expect(screen.getByTestId("insight-last").textContent).toContain("7 dni temu");
    vi.useRealTimers();
  });

  it("switches the chart metric and its headline value", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Ciężar podnoszony w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("60 kg");
    fireEvent.click(screen.getByRole("button", { name: "1RM" }));
    expect(screen.getByText("Szac. 1RM w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("84 kg");
    expect(screen.queryByRole("button", { name: "Objętość" })).toBeNull();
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

    describe("scrubbing (#152)", () => {
      const chart = () => {
        render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
        const svg = screen.getByRole("img", { name: "Ciężar podnoszony w czasie" });
        // 300 x 180 box for a 100 x 60 viewBox: 3 px per unit, no letterboxing.
        svg.getBoundingClientRect = () => ({ left: 10, top: 0, width: 300, height: 180, right: 310, bottom: 180, x: 10, y: 0, toJSON: () => ({}) });
        return svg;
      };

      it("shows the nearest point's date and value while pressed and hides on release", () => {
        const svg = chart();
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
        fireEvent.pointerDown(svg, { pointerId: 1, pointerType: "touch", clientX: 10 + 60 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toBe("1 mar 2026 · 100 kg");
        fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", clientX: 10 + 270 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toBe("8 mar 2026 · 60 kg");
        fireEvent.pointerUp(svg, { pointerId: 1, pointerType: "touch" });
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
      });

      it("does not open the enlarged chart after a scrub, and follows a hovering mouse", () => {
        const svg = chart();
        fireEvent.pointerDown(svg, { pointerId: 1, pointerType: "touch", clientX: 70 });
        fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", clientX: 200 });
        fireEvent.pointerUp(svg, { pointerId: 1, pointerType: "touch" });
        fireEvent.click(svg);
        expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(1);
        fireEvent.pointerMove(svg, { pointerId: 2, pointerType: "mouse", clientX: 70 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toContain("100 kg");
        fireEvent.pointerLeave(svg, { pointerId: 2, pointerType: "mouse" });
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
      });
    });
  });
});
