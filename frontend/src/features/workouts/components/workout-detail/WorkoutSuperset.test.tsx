// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import type { Workout, WorkoutItem } from "@/types/workout";

const rest = vi.hoisted(() => ({ startRest: vi.fn() }));
vi.mock("./restTimerStore", () => ({ startRest: rest.startRest, dismissRestOffer: () => undefined }));

const noop = () => {};
const mk = (id: string, order: number, supersetGroup: string | null = null): WorkoutItem => ({
  id,
  workoutId: "w1",
  exerciseId: `ex-${id}`,
  orderInWorkout: order,
  supersetGroup,
  createdAt: "",
  updatedAt: "",
  exercise: { id: `ex-${id}`, name: `Ćwiczenie ${id}`, muscleGroups: [] },
  sets: [],
});

function renderList(items: WorkoutItem[], extra: Partial<ComponentProps<typeof WorkoutExerciseList>> = {}) {
  return render(
    <WorkoutExerciseList
      items={items}
      pendingSetDelete={null}
      isCompleted={false}
      isEditMode={false}
      expandedItemId={null}
      allStats={[]}
      latestSetsByExerciseId={new Map()}
      previousSetsByExerciseId={new Map()}
      historyByExerciseId={null}
      onToggleExpand={noop}
      onUpdateSet={noop}
      onDeleteSet={noop}
      onAddSet={noop}
      onDeleteExercise={noop}
      onUpdateExerciseNotes={async () => {}}
      {...extra}
    />,
  );
}

describe("workout superset frame, markers and menu (#341)", () => {
  afterEach(cleanup);

  it("shows a pair together (the second right after the first) in one frame, A1/A2 instead of #n", () => {
    renderList([mk("i1", 1, "g1"), mk("i2", 2), mk("i3", 3, "g1")]);
    const frame = screen.getByTestId("workout-superset-frame-i1");
    expect(frame.textContent).toContain("⇄ SUPERSERIA");
    expect(frame.textContent).not.toContain("ZALECANA");
    expect(frame.querySelectorAll("[data-testid^='workout-item-sets-']")).toHaveLength(2);
    expect(screen.getByTestId("workout-item-superset-i1").textContent).toBe("A1");
    expect(screen.getByTestId("workout-item-superset-i3").textContent).toBe("A2");
    expect(frame.querySelector("[data-testid='workout-item-sets-i3']")).toBeTruthy();
    expect(screen.queryByText("1")).toBeNull();
    expect(screen.queryByText("2")).toBeNull();
    expect(screen.getByText("3")).toBeTruthy(); // the unpaired exercise keeps its marker, numbered in display order
    // i1, i3, then i2 in the document
    const rows = screen.getAllByTestId(/workout-item-sets-/).map((e) => e.dataset.testid);
    expect(rows).toEqual(["workout-item-sets-i1", "workout-item-sets-i3", "workout-item-sets-i2"]);
  });

  it("calls the pair ZALECANA SUPERSERIA when the plan has it, and numbers the next pair B1/B2", () => {
    const planItems = [
      { exerciseId: "ex-i1", orderInPlan: 1, supersetGroup: "g1" },
      { exerciseId: "ex-i2", orderInPlan: 2, supersetGroup: "g1" },
    ];
    renderList([mk("i1", 1, "g1"), mk("i2", 2, "g1"), mk("i3", 3, "g2"), mk("i4", 4, "g2")], { planItems });
    expect(screen.getByTestId("workout-superset-frame-i1").textContent).toContain("⇄ ZALECANA SUPERSERIA");
    expect(screen.getByTestId("workout-superset-frame-i3").textContent).toContain("⇄ SUPERSERIA");
    expect(screen.getByTestId("workout-superset-frame-i3").textContent).not.toContain("ZALECANA");
    expect(screen.getByTestId("workout-item-superset-i3").textContent).toBe("B1");
    expect(screen.getByTestId("workout-item-superset-i4").textContent).toBe("B2");
  });

  it("offers '⇄ Połącz w superserię' only outside a pair, and 'Rozłącz superserię' only inside one", () => {
    const onOpenSuperset = vi.fn();
    const onUnlinkSuperset = vi.fn();
    const items = [mk("i1", 1), mk("i2", 2, "g1"), mk("i3", 3, "g1")];
    renderList(items, { onOpenSuperset, onUnlinkSuperset, expandedItemId: "i1" });
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.queryByText("Rozłącz superserię")).toBeNull();
    fireEvent.click(screen.getByText("⇄ Połącz w superserię"));
    expect(onOpenSuperset).toHaveBeenCalledExactlyOnceWith("i1");

    cleanup();
    renderList(items, { onOpenSuperset, onUnlinkSuperset, expandedItemId: "i3" });
    fireEvent.click(screen.getByTestId("workout-item-more-i3"));
    expect(screen.queryByText("⇄ Połącz w superserię")).toBeNull();
    fireEvent.click(screen.getByText("Rozłącz superserię"));
    expect(onUnlinkSuperset).toHaveBeenCalledExactlyOnceWith("i3");
  });
});

describe("rest timer in a superset (#341)", () => {
  const handlers = (items: WorkoutItem[], extra: Partial<Parameters<typeof useWorkoutSetHandlers>[0]> = {}) =>
    renderHook(() =>
      useWorkoutSetHandlers({
        workoutRef: { current: { items } as unknown as Workout },
        workoutId: "w1",
        onBack: noop,
        addSet: vi.fn(() => Promise.resolve()),
        updateSet: vi.fn(),
        deleteSet: vi.fn(),
        deleteExercise: vi.fn(() => Promise.resolve()),
        addExercise: vi.fn(() => Promise.resolve()),
        ...extra,
      }),
    ).result;

  afterEach(() => rest.startRest.mockClear());

  it("does not start after a set of the first exercise of a pair, but does after the second", async () => {
    const result = handlers([mk("i1", 1, "g1"), mk("i2", 2, "g1"), mk("i3", 3)]);
    await act(() => result.current.handleAddSet("i1", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).not.toHaveBeenCalled();
    await act(() => result.current.handleAddSet("i2", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).toHaveBeenCalledTimes(1);
    await act(() => result.current.handleAddSet("i3", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).toHaveBeenCalledTimes(2);
  });

  it("starts after every set when the items are not paired or the group has one member", async () => {
    const result = handlers([mk("i1", 1, "g1"), mk("i2", 2), mk("i3", 3, "g2")]);
    await act(() => result.current.handleAddSet("i1", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).toHaveBeenCalledTimes(1);
    // a pair far apart in the stored order: the lower index is the first
    const far = handlers([mk("i1", 1, "g1"), mk("i2", 2), mk("i3", 3, "g1")]);
    await act(() => far.current.handleAddSet("i1", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).toHaveBeenCalledTimes(1);
    await act(() => far.current.handleAddSet("i3", { weight: 50, repetitions: 8 }));
    expect(rest.startRest).toHaveBeenCalledTimes(2);
  });

  it("a swap carries the plan's superset group and the old place to the new exercise", async () => {
    const addExercise = vi.fn(() => Promise.resolve());
    const result = handlers([mk("i1", 1)], { addExercise, entriesFor: (id) => (id === "alt" ? [{ exerciseId: "alt", supersetGroup: "g9" }] : [{ exerciseId: id }]) });
    await act(() => result.current.handleSwapExercise("i1", "alt"));
    expect(addExercise).toHaveBeenCalledExactlyOnceWith({ exerciseId: "alt", supersetGroup: "g9", order: 1 });
    addExercise.mockClear();
    await act(() => result.current.handleSwapExercise("i1", "other"));
    expect(addExercise).toHaveBeenCalledExactlyOnceWith({ exerciseId: "other", order: 1 });
  });
});
