// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PlanHistoryModal } from "./PlanHistoryModal";

const version = (v: number, isCurrent: boolean, exercises: string[], workouts: { id: string; name: string | null; sets: number }[]) => ({
  version: v,
  name: "Push",
  shortName: null,
  isPublic: false,
  exercises: exercises.map((name, i) => ({ exerciseId: `e${i}`, name })),
  createdAt: "2026-01-0" + v + "T10:00:00.000Z",
  isCurrent,
  workouts: workouts.map((w) => ({ id: w.id, workoutDate: "2026-01-15T10:00:00.000Z", workoutName: w.name, setCount: w.sets })),
});

const data = vi.hoisted(() => ({ getPlanHistory: vi.fn() }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));

describe("PlanHistoryModal versions (ADR 046)", () => {
  afterEach(cleanup);

  const open = async (onOpenWorkout = vi.fn()) => {
    data.getPlanHistory.mockResolvedValue([
      version(2, true, ["Wyciskanie", "Przysiad"], [{ id: "w2", name: "Push B", sets: 12 }]),
      version(1, false, ["Wyciskanie"], [{ id: "w1", name: null, sets: 1 }, { id: "w0", name: "Push A", sets: 9 }]),
    ]);
    const onClose = vi.fn();
    render(<PlanHistoryModal planId="p1" onClose={onClose} onOpenWorkout={onOpenWorkout} />);
    await screen.findByText("Wersja 2");
    return { onClose, onOpenWorkout };
  };

  it("lists versions newest first, marks only the current one 'Bieżąca' and groups workouts per version", async () => {
    await open();
    expect(data.getPlanHistory).toHaveBeenCalledWith("p1");
    const headings = screen.getAllByText(/^Wersja \d/).map((e) => e.textContent);
    expect(headings[0]).toContain("Wersja 2");
    expect(headings[1]).toContain("Wersja 1");
    expect(screen.getAllByText("Bieżąca")).toHaveLength(1);
    expect(within(screen.getByText(/^Wersja 2/).closest("div")!).getByText("Bieżąca")).toBeTruthy();
    const [v2, v1] = screen.getAllByText(/Treningi na tej wersji/);
    expect(v2!.textContent).toBe("Treningi na tej wersji (1)");
    expect(v1!.textContent).toBe("Treningi na tej wersji (2)");
    expect(screen.getByText("Push B")).toBeTruthy();
    expect(screen.getByText(/12 serii/)).toBeTruthy();
    expect(screen.getByText(/1 seria/)).toBeTruthy();
  });

  it("a version without workouts says so; its exercises open with the arrow", async () => {
    data.getPlanHistory.mockResolvedValue([version(1, true, ["Wyciskanie", "Przysiad"], [])]);
    render(<PlanHistoryModal planId="p1" onClose={vi.fn()} />);
    await screen.findByText("Wersja 1");
    expect(screen.getByText("Brak treningów")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("Przysiad")).toBeTruthy();
  });

  it("tapping a workout closes the history and opens that workout", async () => {
    const { onClose, onOpenWorkout } = await open();
    fireEvent.click(screen.getByText("Push A"));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenWorkout).toHaveBeenCalledExactlyOnceWith("w0");
  });

  it("shows the error when the history cannot be loaded", async () => {
    data.getPlanHistory.mockRejectedValue(new Error("Brak połączenia"));
    render(<PlanHistoryModal planId="p1" onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("Brak połączenia")).toBeTruthy());
  });
});
