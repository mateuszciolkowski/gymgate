// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutItem } from "@/types/workout";
import { vi } from "vitest";
import { WorkoutExerciseList } from "./WorkoutExerciseList";

const item = (overrides: Partial<WorkoutItem>): WorkoutItem => ({
  id: "temp_item_1",
  clientId: "temp_item_1",
  workoutId: "w1",
  exerciseId: "bench",
  orderInWorkout: 1,
  createdAt: "2026-01-10T00:00:00.000Z",
  updatedAt: "2026-01-10T00:00:00.000Z",
  exercise: { id: "bench", name: "Wyciskanie sztangi", muscleGroups: [] },
  sets: [],
  ...overrides,
});

const noop = () => {};

function Harness({ items }: { items: WorkoutItem[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <WorkoutExerciseList
      items={items}
      pendingSetDelete={null}
      isCompleted={false}
      isEditMode={false}
      expandedItemId={expanded}
      allStats={[]}
      latestSetsByExerciseId={new Map()}
      previousSetsByExerciseId={new Map()}
      historyByExerciseId={null}
      onToggleExpand={(key) => setExpanded((prev) => (prev === key ? null : key))}
      onUpdateSet={noop}
      onDeleteSet={noop}
      onAddSet={noop}
      onDeleteExercise={noop}
      onUpdateExerciseNotes={() => Promise.resolve()}
    />
  );
}

describe("WorkoutExerciseList (#223)", () => {
  it("keeps a just-added exercise expanded when its temp id is swapped for the server id", () => {
    const { rerender } = render(<Harness items={[item({})]} />);
    fireEvent.click(screen.getByText("Wyciskanie sztangi"));
    expect(screen.getByText("Wpisz sam")).toBeTruthy();

    // The server answered (directly, from the sync queue or a refresh): new id, same clientId.
    rerender(<Harness items={[item({ id: "srv-item-1" })]} />);
    expect(screen.getByText("Wpisz sam")).toBeTruthy();
  });

  it("keeps a just-added set's editor open when the set's temp id is swapped for the server id", () => {
    const set = (id: string) => ({
      id, clientId: "temp_set_1", itemId: "srv-item-1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "",
    });
    const withSet = (id: string) => [item({ id: "srv-item-1", sets: [set(id)] })];
    const { rerender } = render(<Harness items={withSet("temp_set_1")} />);
    fireEvent.click(screen.getByText("Wyciskanie sztangi"));
    fireEvent.click(screen.getByTitle("Edytuj serię"));
    expect(screen.queryByTitle("Edytuj serię")).toBeNull();

    rerender(<Harness items={withSet("srv-set-1")} />);
    expect(screen.queryByTitle("Edytuj serię")).toBeNull();
  });
});

describe("WorkoutExerciseList empty state with a plan (#337)", () => {
  const base = {
    pendingSetDelete: null, isCompleted: false, isEditMode: false, expandedItemId: null, allStats: [],
    latestSetsByExerciseId: new Map(), previousSetsByExerciseId: new Map(), historyByExerciseId: null,
    onToggleExpand: noop, onUpdateSet: noop, onDeleteSet: noop, onAddSet: noop, onDeleteExercise: noop,
    onUpdateExerciseNotes: () => Promise.resolve(),
  };

  it("offers the whole plan and the next exercise", () => {
    const onAll = vi.fn();
    const onNext = vi.fn();
    render(<WorkoutExerciseList {...base} items={[]} planRemaining={{ count: 6, nextName: "Przysiad" }} onAddAllFromPlan={onAll} onAddNextFromPlan={onNext} />);
    expect(screen.getByText("Kolejne z planu: Przysiad")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj wszystkie (6)" }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj następne" }));
    expect(onAll).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("offers add-all only on the empty workout, not once an exercise is in (#383, #384)", () => {
    render(<WorkoutExerciseList {...base} items={[]} planRemaining={{ count: 1, nextName: "Przysiad" }} onAddAllFromPlan={vi.fn()} onAddNextFromPlan={vi.fn()} />);
    expect(screen.queryByText(/Dodaj wszystkie/)).toBeNull();
  });

  it("falls back to the hint without a plan", () => {
    render(<WorkoutExerciseList {...base} items={[]} />);
    expect(screen.getByText("Kliknij „Dodaj ćwiczenie” na dole ekranu")).toBeTruthy();
  });
});
