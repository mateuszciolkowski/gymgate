// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanVersionsModal } from "./PlanVersionsModal";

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

describe("PlanVersionsModal (ADR 052)", () => {
  afterEach(cleanup);

  const open = async (onOpenWorkout = vi.fn()) => {
    data.getPlanHistory.mockResolvedValue([
      version(2, true, ["Wyciskanie", "Przysiad"], [{ id: "w2", name: "Push B", sets: 12 }]),
      version(1, false, ["Wyciskanie"], [{ id: "w1", name: null, sets: 1 }, { id: "w0", name: "Push A", sets: 9 }]),
    ]);
    const onClose = vi.fn();
    render(<PlanVersionsModal planId="p1" onClose={onClose} onOpenWorkout={onOpenWorkout} />);
    await screen.findByTestId("plan-version-2");
    return { onClose, onOpenWorkout };
  };

  it("lists versions current first with range and workout count, without workouts or changes", async () => {
    await open();
    expect(data.getPlanHistory).toHaveBeenCalledWith("p1");
    const rows = screen.getAllByTestId(/^plan-version-\d/);
    expect(rows[0]!.textContent).toContain("Wersja 2");
    expect(rows[0]!.textContent).toContain("Bieżąca");
    expect(rows[0]!.textContent).toContain("1 trening");
    expect(rows[1]!.textContent).toContain("Wersja 1");
    expect(rows[1]!.textContent).toContain("2 treningi");
    expect(screen.getAllByText("Bieżąca")).toHaveLength(1);
    expect(screen.queryByText("Push B")).toBeNull();
  });

  it("a version opens its detail: results, exercises, workouts; back returns to the list", async () => {
    await open();
    fireEvent.click(screen.getByTestId("plan-version-1"));
    expect(screen.getByText("Wersja 1")).toBeTruthy();
    expect(screen.getByText("2 treningi")).toBeTruthy();
    expect(screen.getByText("10 serii łącznie")).toBeTruthy();
    expect(screen.getByText(/Ostatni trening/)).toBeTruthy();
    expect(screen.getByText("Treningi na tej wersji (2)")).toBeTruthy();
    expect(screen.getByText("Push A")).toBeTruthy();
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
    fireEvent.click(screen.getByText("‹ Wersje"));
    expect(screen.getByTestId("plan-version-2")).toBeTruthy();
  });

  it("a version without workouts says so", async () => {
    data.getPlanHistory.mockResolvedValue([version(1, true, ["Wyciskanie"], [])]);
    render(<PlanVersionsModal planId="p1" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByTestId("plan-version-1"));
    expect(screen.getByText("Brak treningów", { selector: "p" })).toBeTruthy();
    expect(screen.queryByText(/Ostatni trening/)).toBeNull();
  });

  it("'Historia zmian' is its own view, reachable from the list and from a detail", async () => {
    await open();
    fireEvent.click(screen.getByText("Historia zmian ›"));
    expect(screen.getByText("Co zmieniło się między wersjami")).toBeTruthy();
    expect(screen.getByText("Przysiad")).toBeTruthy(); // added in version 2
    expect(screen.getByText(/Wersja początkowa/)).toBeTruthy();
    expect(screen.queryByText("Push B")).toBeNull();
    fireEvent.click(screen.getByText("‹ Wersje"));
    fireEvent.click(screen.getByTestId("plan-version-2"));
    fireEvent.click(screen.getByText("Co się zmieniło ›"));
    expect(screen.getByText("Co zmieniło się między wersjami")).toBeTruthy();
  });

  it("tapping a workout closes the dialog and opens that workout", async () => {
    const { onClose, onOpenWorkout } = await open();
    fireEvent.click(screen.getByTestId("plan-version-1"));
    fireEvent.click(screen.getByText("Push A"));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenWorkout).toHaveBeenCalledExactlyOnceWith("w0");
  });

  it("shows the error when the versions cannot be loaded", async () => {
    data.getPlanHistory.mockRejectedValue(new Error("Brak połączenia"));
    render(<PlanVersionsModal planId="p1" onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("Brak połączenia")).toBeTruthy());
  });
});
