// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { UndoToast } from "./UndoToast";
import { SwipeToDelete } from "./SwipeToDelete";
import { SWIPE_COLLAPSE_MS, SWIPE_OUT_MS } from "@/utils/swipeDelete";
import { UNDO_DELAY_MS, useUndoableSetDelete, withoutPendingSet } from "./useUndoableSetDelete";
import type { WorkoutItem } from "@/types/workout";

const item: WorkoutItem = {
  id: "item-1",
  workoutId: "w1",
  exerciseId: "bench",
  orderInWorkout: 0,
  createdAt: "",
  updatedAt: "",
  exercise: { id: "bench", name: "Wyciskanie", muscleGroups: [] },
  sets: [
    { id: "s1", itemId: "item-1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" },
    { id: "s2", itemId: "item-1", setNumber: 2, weight: "62.5", repetitions: 6, createdAt: "", updatedAt: "" },
  ],
};

const noop = () => {};
/** Slide out plus collapse, after which the row is handed to onDelete. */
const ANIM = SWIPE_OUT_MS + SWIPE_COLLAPSE_MS;

/** The card wired like WorkoutDetailScreen does it: set hidden while pending, toast, deferred delete. */
function Harness({ commit }: { commit: (itemId: string, setId: string | null) => void }) {
  const { pending, request, undo } = useUndoableSetDelete(commit);
  const shown = pending ? { ...item, sets: item.sets.filter((s) => s.id !== pending.setId) } : item;
  return (
    <>
      <WorkoutItemCard
        item={shown}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={request}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={async () => {}}
      />
      {pending && <UndoToast message="Usunięto serię" onUndo={undo} />}
    </>
  );
}

const pointer = (el: Element, type: string, clientX: number, clientY: number) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, clientX, clientY }));

function swipe(row: Element, from: number, to: number, dy = 0) {
  vi.spyOn(row, "getBoundingClientRect").mockReturnValue({ width: 300 } as DOMRect);
  pointer(row, "pointerdown", from, 100);
  pointer(row, "pointermove", from + 20, 100 + dy / 2);
  pointer(row, "pointermove", to, 100 + dy);
  pointer(row, "pointerup", to, 100 + dy);
}

/** The swipe rows of the sets; the first one is the exercise card around them. */
const setRows = () => screen.getAllByTestId("swipe-row").slice(1);

describe("swipe right to delete a set (#146)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hides the row with a toast, undo restores it without deleting", () => {
    const commit = vi.fn();
    render(<Harness commit={commit} />);
    swipe(setRows()[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(setRows()).toHaveLength(1);
    expect(screen.getByText("Usunięto serię")).toBeTruthy();

    fireEvent.click(screen.getByText("Cofnij"));
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS * 2));
    expect(commit).not.toHaveBeenCalled();
  });

  it("deletes exactly once when the timer ends", () => {
    const commit = vi.fn();
    render(<Harness commit={commit} />);
    swipe(setRows()[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(commit).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith("item-1", "s1");
    expect(screen.queryByText("Usunięto serię")).toBeNull();
  });

  it("leaving mid-animation deletes at once and fires no timer later", () => {
    const onDelete = vi.fn();
    const { unmount } = render(<SwipeToDelete onDelete={onDelete}><p>seria</p></SwipeToDelete>);
    swipe(screen.getByTestId("swipe-row"), 60, 250);
    act(() => void vi.advanceTimersByTime(SWIPE_OUT_MS));
    expect(onDelete).not.toHaveBeenCalled();
    unmount();
    expect(onDelete).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a short swipe, a vertical drag and a drawer-edge start do nothing", () => {
    const commit = vi.fn();
    render(<Harness commit={commit} />);
    const row = setRows()[0];
    swipe(row, 60, 90); // under half the button: snaps back
    swipe(row, 60, 200, 200); // mostly vertical
    swipe(row, 10, 250); // starts in the drawer edge zone
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS + 300));
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();
    expect(commit).not.toHaveBeenCalled();
  });

  it("'Usuń serię' in the editor and 'Usuń ćwiczenie' in the menu delete without a question, with Cofnij (ADR 023)", () => {
    const commit = vi.fn();
    const { unmount } = render(<Harness commit={commit} />);
    expect(screen.queryByText("Usuń serię")).toBeNull();
    fireEvent.click(screen.getAllByTitle("Edytuj serię")[0]);
    fireEvent.click(screen.getByText("Usuń serię"));
    expect(setRows()).toHaveLength(1);
    fireEvent.click(screen.getByText("Cofnij"));
    expect(setRows()).toHaveLength(2);
    unmount();
    render(<ExerciseHarness commit={commit} expanded />);
    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    fireEvent.click(screen.getByTestId("workout-item-delete-item-1"));
    expect(screen.queryByText("Wyciskanie")).toBeNull();
    expect(commit).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS));
    expect(commit).toHaveBeenCalledExactlyOnceWith("item-1", null);
  });

  it("a partial swipe leaves the red button open; tapping it deletes (ADR 015)", () => {
    const commit = vi.fn();
    render(<Harness commit={commit} />);
    swipe(setRows()[0], 60, 130);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(setRows()).toHaveLength(1);
    expect(screen.getByText("Usunięto serię")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS));
    expect(commit).toHaveBeenCalledWith("item-1", "s1");
  });

  it("an open row closes on a tap on it or elsewhere, without deleting", () => {
    const commit = vi.fn();
    render(<Harness commit={commit} />);
    const row = setRows()[0];
    swipe(row, 60, 130);
    fireEvent.click(row.lastElementChild!.lastElementChild!);
    expect(screen.queryByRole("button", { name: "Usuń" })).toBeNull();

    swipe(row, 60, 130);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("button", { name: "Usuń" })).toBeNull();
    act(() => void vi.advanceTimersByTime(ANIM + UNDO_DELAY_MS));
    expect(commit).not.toHaveBeenCalled();
  });

  it("a second delete commits the first at once; leaving the screen commits the pending one", () => {
    const commit = vi.fn();
    const { unmount } = render(<Harness commit={commit} />);
    swipe(setRows()[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    swipe(setRows()[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenLastCalledWith("item-1", "s1");
    unmount();
    expect(commit).toHaveBeenCalledTimes(2);
    expect(commit).toHaveBeenLastCalledWith("item-1", "s2");
  });
});

/** The card with exercise swipe on, as WorkoutExerciseList wires it (ADR 014). */
function ExerciseHarness({ commit, expanded = false }: { commit: (itemId: string, setId: string | null) => void; expanded?: boolean }) {
  const { pending, request, undo } = useUndoableSetDelete(commit);
  return (
    <>
      {withoutPendingSet([item], pending).map((i) => (
        <WorkoutItemCard
          key={i.id}
          item={i}
          exerciseNumber={1}
          isCompleted={false}
          isExpanded={expanded}
          onToggleExpand={noop}
          onUpdateSet={noop}
          onDeleteSet={request}
          onAddSet={noop}
          onDeleteExercise={(id) => request(id, null)}
          onUpdateExerciseNotes={async () => {}}
        />
      ))}
      {pending && <UndoToast message={pending.setId === null ? "Usunięto ćwiczenie" : "Usunięto serię"} onUndo={undo} />}
    </>
  );
}

describe("swipe right to remove an exercise from the workout (ADR 014)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hides the card with a toast and deletes the exercise after the undo window", () => {
    const commit = vi.fn();
    render(<ExerciseHarness commit={commit} />);
    swipe(screen.getAllByTestId("swipe-row")[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    expect(screen.queryByText("Wyciskanie")).toBeNull();
    expect(screen.getByText("Usunięto ćwiczenie")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS));
    expect(commit).toHaveBeenCalledWith("item-1", null);
  });

  it("Cofnij brings the exercise back without deleting", () => {
    const commit = vi.fn();
    render(<ExerciseHarness commit={commit} />);
    swipe(screen.getAllByTestId("swipe-row")[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM));
    fireEvent.click(screen.getByText("Cofnij"));
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(UNDO_DELAY_MS * 2));
    expect(commit).not.toHaveBeenCalled();
  });

  it("an expanded card does not swipe as a whole; only its sets do", () => {
    const commit = vi.fn();
    render(<ExerciseHarness commit={commit} expanded />);
    swipe(screen.getAllByTestId("swipe-row")[0], 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM + UNDO_DELAY_MS));
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
    expect(commit).not.toHaveBeenCalled();
  });

  it("a set swiped inside the card deletes only that set", () => {
    const commit = vi.fn();
    render(<ExerciseHarness commit={commit} expanded />);
    const [, firstSet] = screen.getAllByTestId("swipe-row");
    swipe(firstSet, 60, 250);
    act(() => void vi.advanceTimersByTime(ANIM + UNDO_DELAY_MS));
    expect(commit).toHaveBeenCalledWith("item-1", "s1");
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
  });
});

describe("withoutPendingSet after sync swapped a temp id (ADR 014)", () => {
  it("still hides the exercise and the set by their temp ids, kept in clientId", () => {
    const swapped: WorkoutItem = { ...item, id: "item-real", clientId: "temp_item_1", sets: [{ ...item.sets[0], id: "s-real", clientId: "temp_set_1" }] };
    expect(withoutPendingSet([swapped], { itemId: "temp_item_1", setId: null })).toEqual([]);
    expect(withoutPendingSet([swapped], { itemId: "temp_item_1", setId: "temp_set_1" })[0].sets).toEqual([]);
  });
});
