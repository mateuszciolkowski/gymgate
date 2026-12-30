// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByText("Wpisz wynik")).toBeTruthy();

    // The server answered (directly, from the sync queue or a refresh): new id, same clientId.
    rerender(<Harness items={[item({ id: "srv-item-1" })]} />);
    expect(screen.getByText("Wpisz wynik")).toBeTruthy();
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

describe("exercises of a workout (ADR 080)", () => {
  afterEach(cleanup);

  const items = ["a", "b", "c"].map((id, i) => item({ id, clientId: undefined, exerciseId: id, orderInWorkout: i, exercise: { id, name: `Ćwiczenie ${id}`, muscleGroups: [] } }));
  const card = (id: string) => document.querySelector(`[data-item-key="${id}"]`)!.className;

  it("joins closed neighbours into one card; the open one stands out alone", () => {
    render(<Harness items={items} />);
    expect(card("a")).toContain("gg-joined-below");
    expect(card("b")).toContain("gg-joined-above");
    expect(card("b")).toContain("gg-joined-below");
    expect(card("c")).not.toContain("gg-joined-below");

    fireEvent.click(screen.getByText("Ćwiczenie a"));
    expect(card("a")).toContain("gg-item-open");
    expect(card("a")).not.toContain("gg-joined");
    expect(card("b")).not.toContain("gg-joined-above");
    expect(card("c")).toContain("gg-joined-above");
  });

  it("keeps an unsaved note when another exercise is opened", () => {
    render(<Harness items={items} />);
    fireEvent.click(screen.getByText("Ćwiczenie b"));
    fireEvent.click(screen.getByLabelText("Więcej akcji"));
    fireEvent.click(screen.getByText("Dodaj notatkę"));
    fireEvent.change(screen.getByPlaceholderText("Wpisz notatkę…"), { target: { value: "wąsko" } });
    fireEvent.click(screen.getByText("Ćwiczenie a"));
    fireEvent.click(screen.getByText("Ćwiczenie b"));
    expect((screen.getByPlaceholderText("Wpisz notatkę…") as HTMLTextAreaElement).value).toBe("wąsko");
  });

  it("names the next set and marks a saved one as done; the whole row edits it", () => {
    const set = { id: "s1", itemId: "a", setNumber: 1, weight: "67.5", repetitions: 8, createdAt: "", updatedAt: "" };
    render(<Harness items={[{ ...items[0]!, sets: [set] }]} />);
    fireEvent.click(screen.getByText("Ćwiczenie a"));
    expect(screen.getByRole("heading", { name: "Seria 2 z 3" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edytuj serię 1: 67,5 kg × 8" }));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("67,5");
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
    expect(screen.getByText("Pierwsze: Przysiad")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj wszystkie (6)" }));
    fireEvent.click(screen.getByRole("button", { name: "Po kolei" }));
    expect(onAll).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("offers add-all only on the empty workout, not once an exercise is in (#383, #384)", () => {
    render(<WorkoutExerciseList {...base} items={[]} planRemaining={{ count: 1 }} onAddAllFromPlan={vi.fn()} onAddNextFromPlan={vi.fn()} />);
    expect(screen.queryByText(/Dodaj wszystkie/)).toBeNull();
  });

  it("without a plan it suggests the first exercise; a plan with exercises left goes first (ADR 141)", () => {
    const { rerender } = render(<WorkoutExerciseList {...base} items={[]} firstExercise={<p>Od czego zaczynasz?</p>} />);
    expect(screen.getByText("Od czego zaczynasz?")).toBeTruthy();
    rerender(<WorkoutExerciseList {...base} items={[]} firstExercise={<p>Od czego zaczynasz?</p>} planRemaining={{ count: 2, planName: "Push" } as never} />);
    expect(screen.queryByText("Od czego zaczynasz?")).toBeNull();
  });

  it("a finished workout without exercises has no hint to add one", () => {
    render(<WorkoutExerciseList {...base} items={[]} />);
    expect(screen.queryByText("Od czego zaczynasz?")).toBeNull();
  });
});
