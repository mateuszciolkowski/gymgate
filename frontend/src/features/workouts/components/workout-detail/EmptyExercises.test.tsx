// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { EmptyExercisesModal } from "./EmptyExercisesModal";
import { prepareCompletion } from "./useUndoableSetDelete";
import type { WorkoutItem } from "@/types/workout";

const mk = (id: string, name: string, sets: number): WorkoutItem => ({
  id,
  workoutId: "w1",
  exerciseId: `ex-${id}`,
  orderInWorkout: 0,
  createdAt: "",
  updatedAt: "",
  exercise: { id: `ex-${id}`, name, muscleGroups: [] },
  sets: Array.from({ length: sets }, (_, n) => ({
    id: `${id}-s${n}`,
    itemId: id,
    setNumber: n + 1,
    weight: "50",
    repetitions: 5,
    createdAt: "",
    updatedAt: "",
  })),
});

/** Mirrors WorkoutDetailScreen: gate, modal, "Usuń puste i zakończ" = delete items then complete (#202). */
function Finish({ items, log }: { items: WorkoutItem[]; log: string[] }) {
  const [empty, setEmpty] = useState<{ id: string; name: string }[] | null>(null);
  return (
    <>
      <button
        onClick={() => {
          const ready = prepareCompletion(items, null, () => log.push("flush"));
          if (ready.ok) log.push("complete");
          else if (ready.empty.length > 0) setEmpty(ready.empty);
          else log.push(`blocked:${ready.problem}`);
        }}
      >
        finish
      </button>
      <EmptyExercisesModal
        names={empty ? empty.map((e) => e.name) : null}
        onClose={() => setEmpty(null)}
        onConfirm={() => {
          for (const e of empty ?? []) log.push(`delete:${e.id}`);
          setEmpty(null);
          log.push("complete");
        }}
      />
    </>
  );
}

describe("finishing with exercises without sets (#202)", () => {
  afterEach(cleanup);

  it("shows the sheet with the names and writes nothing yet", () => {
    const log: string[] = [];
    render(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0), mk("c", "Martwy ciąg", 0)]} log={log} />);
    fireEvent.click(screen.getByText("finish"));
    expect(screen.getByText("Ćwiczenia bez serii")).toBeTruthy();
    expect(screen.getByTestId("empty-exercises-list").textContent).toBe("PrzysiadMartwy ciąg");
    expect(log).toEqual([]);
  });

  it("'Usuń puste i zakończ' removes the empty items, then completes", () => {
    const log: string[] = [];
    render(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0)]} log={log} />);
    fireEvent.click(screen.getByText("finish"));
    fireEvent.click(screen.getByText("Usuń puste i zakończ"));
    expect(log).toEqual(["delete:b", "complete"]);
    expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull();
  });

  it("'Wróć do treningu' changes nothing", async () => {
    const log: string[] = [];
    render(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0)]} log={log} />);
    fireEvent.click(screen.getByText("finish"));
    fireEvent.click(screen.getByText("Wróć do treningu"));
    await waitFor(() => expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull());
    expect(log).toEqual([]);
  });

  it("a workout with no sets at all keeps the blocking message", () => {
    const log: string[] = [];
    render(<Finish items={[mk("a", "Wyciskanie", 0), mk("b", "Przysiad", 0)]} log={log} />);
    fireEvent.click(screen.getByText("finish"));
    expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull();
    expect(log[0]).toMatch(/^blocked:Ćwiczenie "Wyciskanie" nie ma żadnych serii/);
  });

  it("an empty workout keeps its message; a pending delete that empties an exercise counts", () => {
    expect(prepareCompletion([], null, vi.fn())).toMatchObject({ ok: false, empty: [] });
    const flush = vi.fn();
    const r = prepareCompletion([mk("a", "A", 2), mk("b", "B", 1)], { itemId: "b", setId: "b-s0" }, flush);
    expect(r).toMatchObject({ ok: false, empty: [{ id: "b", name: "B" }] });
    expect(flush).not.toHaveBeenCalled();
  });
});
