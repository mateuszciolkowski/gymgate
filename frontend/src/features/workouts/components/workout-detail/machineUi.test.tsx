// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ExerciseStats, Workout, WorkoutItem } from "@/types/workout";
import { exerciseMachines, machineContext, type ItemMachineView } from "./machineContext";
import { MachineSheet } from "./MachineSheet";
import { WorkoutItemCard } from "./WorkoutItemCard";

const setItemMachine = vi.fn(() => Promise.resolve());
vi.mock("@/contexts/data", () => ({ useData: () => ({ setItemMachine }) }));
const addGymMachine = vi.fn(async (input: { gymId: string; name: string }) => ({ id: "new", ...input }));
vi.mock("@/utils/gymMachines", () => ({ addGymMachine: (input: { gymId: string; name: string }) => addGymMachine(input), renameGymMachine: vi.fn(), deleteGymMachine: vi.fn() }));

const NOW = "2026-03-01T10:00:00.000Z";
const day = (n: number) => new Date(Date.parse(NOW) - n * 86_400_000).toISOString();
const set = (weight: number, reps = 10, setNumber = 1) => ({ id: `s${weight}${reps}${setNumber}`, itemId: "x", setNumber, weight: String(weight), repetitions: reps, createdAt: NOW, updatedAt: NOW });
const cableItem = (id: string, over: Partial<WorkoutItem> = {}): WorkoutItem => ({
  id,
  workoutId: "w",
  exerciseId: "e1",
  orderInWorkout: 1,
  createdAt: NOW,
  updatedAt: NOW,
  exercise: { id: "e1", name: "Wyciąg", muscleGroups: ["BACK"], equipment: "CABLE" },
  sets: [],
  ...over,
});
const workout = (id: string, date: string, item: WorkoutItem, over: Partial<Workout> = {}): Workout => ({
  id,
  userId: "u",
  workoutDate: date,
  status: "COMPLETED",
  gymId: "home",
  createdAt: date,
  updatedAt: date,
  items: [item],
  ...over,
});
const gate = { id: "gate", gymId: "home", name: "Brama szeroka" };
const context = (current: WorkoutItem, history: Workout[], machines = [gate]) => {
  const open = workout("now", NOW, current, { status: "DRAFT" });
  return machineContext({ workout: open, workouts: [...history, open], machines, gymNames: { home: "Dom" }, defaultGymId: "home", step: 2.5, now: NOW });
};
// Three sessions on the gate, each 21 days from a standard session at twice its value: factor 2, "sure".
const learned = [10, 30, 50, 70, 90, 110].map((n, i) => workout(`h${i}`, day(n + 100), cableItem(`h${i}`, i % 2 ? { gymMachineId: "gate", sets: [set(20)] } : { sets: [set(40)] })));

describe("machine context (#304)", () => {
  it("a user who trains in one place sees no chip and no hint", () => {
    const history = [workout("a", day(7), cableItem("a", { sets: [set(40)] })), workout("b", day(3), cableItem("b", { sets: [set(42)] }))];
    const view = context(cableItem("i1"), history, []).items.get("i1")!;
    expect(view).toMatchObject({ showChip: false, hint: null, label: "Standardowa · Dom", lastBest: expect.any(Number) });
  });

  it("the chip shows once the gym has machines; a free-weight exercise has no view at all", () => {
    const ctx = context(cableItem("i1"), [workout("a", day(7), cableItem("a", { sets: [set(40)] }))]);
    expect(ctx.items.get("i1")?.showChip).toBe(true);
    expect(ctx.items.get("i1")?.choices.map((c) => c.label)).toEqual(["Standardowa · Dom", "Brama szeroka · Dom"]);
    const bench = cableItem("i2", { exercise: { id: "e1", name: "Wyciskanie", muscleGroups: [], equipment: "BARBELL" } });
    expect(context(bench, []).items.size).toBe(0);
  });

  it("a machine known only from another exercise of the workout does not show the chip of a one-setup exercise", () => {
    const away = { id: "gate", gymId: "away", name: "Brama szeroka" };
    const pull = (id: string, over: Partial<WorkoutItem> = {}) => cableItem(id, { exerciseId: "e2", exercise: { id: "e2", name: "Ściąganie", muscleGroups: ["BACK"], equipment: "CABLE" }, ...over });
    const pullHistory = [10, 30, 50, 70, 90, 110].map((n, i) => workout(`p${i}`, day(n + 100), pull(`p${i}`, i % 2 ? { gymMachineId: "gate", sets: [set(20)] } : { sets: [set(40)] })));
    const ownHistory = [workout("a", day(7), cableItem("a", { sets: [set(40)] }))];
    const open = workout("now", NOW, cableItem("i1"), { status: "DRAFT", items: [cableItem("i1"), pull("i2")] });
    const ctx = machineContext({ workout: open, workouts: [...pullHistory, ...ownHistory, open], machines: [away], gymNames: { home: "Dom" }, defaultGymId: "home", step: 2.5, now: NOW });
    const view = ctx.items.get("i1")!;
    expect(view.ratios.setups["m:gate"]).toMatchObject({ status: "rough", sessions: 0 });
    expect(view.showChip).toBe(false);
  });

  it("a deleted machine counts as the standard one", () => {
    const view = context(cableItem("i1", { gymMachineId: "gone" }), []).items.get("i1")!;
    expect(view).toMatchObject({ setup: "g:home", gymMachineId: null, label: "Standardowa · Dom" });
  });

  it("on the reference after the standard history, the hint of a 'sure' machine rounds down to the step", () => {
    const history = [...learned, workout("last", day(5), cableItem("last", { sets: [set(45, 10)] }))];
    const view = context(cableItem("i1", { gymMachineId: "gate" }), history).items.get("i1")!;
    expect(view.ratios.setups["m:gate"]?.status).toBe("sure");
    expect(view.hint).toEqual({ kind: "sure", weight: 22.5 });
    expect(view.referenceWeight).toBe(45);
  });

  it("the exercise twice in one workout on two machines: each card and the reference weight read only their own items", () => {
    const mix = workout("mix", day(5), cableItem("m1", { gymMachineId: "gate", sets: [set(50, 1)] }), {
      items: [cableItem("m1", { gymMachineId: "gate", sets: [set(50, 1)] }), cableItem("m2", { orderInWorkout: 2, sets: [set(45)] })],
    });
    const history = [...learned, mix];
    const machines = exerciseMachines({ exerciseId: "e1", equipmentOf: () => "CABLE", workouts: history, machines: [gate], gymNames: { home: "Dom" }, defaultGymId: "home", step: 2.5, now: NOW })!;
    const card = (key: string) => machines.cards.find((c) => c.key === key)!;
    expect(card("g:home").last).toBe("45 kg × 10");
    expect(card("m:gate").last).toBe("50 kg × 1");
    expect(card("m:gate").equivalence).toEqual({ reference: 45, here: 22.5 });
    expect(context(cableItem("i1", { gymMachineId: "gate" }), history).items.get("i1")!.referenceWeight).toBe(45);
  });
});

describe("machine UI in the workout (#304)", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const baseView = (over: Partial<ItemMachineView> = {}): ItemMachineView => ({
    setup: "g:home",
    gymMachineId: null,
    usualRatio: false,
    label: "Standardowa · Dom",
    showChip: true,
    choices: [
      { key: "g:home", gymMachineId: null, label: "Standardowa · Dom", name: null },
      { key: "m:gate", gymMachineId: "gate", label: "Brama szeroka · Dom", name: "Brama szeroka" },
    ],
    gymId: "home",
    canUsual: false,
    hint: null,
    referenceWeight: null,
    referenceLabel: "",
    lastBest: null,
    referenceLevel: null,
    ratios: { reference: "g:home", setups: { "g:home": { factor: 1, status: "reference", samples: 0, sessions: 3 } } },
    ...over,
  });
  const stats: ExerciseStats = {
    id: "st",
    userId: "u",
    exerciseId: "e1",
    maxWeight: "90",
    maxWeightReps: 5,
    maxWeightDate: NOW,
    lastWeight: "80",
    lastReps: 8,
    lastWorkoutDate: NOW,
    totalWorkouts: 3,
  };
  const noop = () => {};
  const card = (over: Partial<Parameters<typeof WorkoutItemCard>[0]> = {}) => (
    <WorkoutItemCard
      item={cableItem("i1")}
      exerciseNumber={1}
      isCompleted={false}
      isExpanded
      onToggleExpand={noop}
      onUpdateSet={noop}
      onDeleteSet={noop}
      onAddSet={noop}
      onDeleteExercise={noop}
      onUpdateExerciseNotes={vi.fn()}
      {...over}
    />
  );

  it("shows no chip when the view says so, and 'Zmień maszynę' only for a machine-type exercise", () => {
    const { unmount } = render(card());
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.queryByText("Zmień maszynę")).toBeNull();
    unmount();
    render(card({ machine: baseView({ showChip: false }) }));
    expect(screen.queryByTestId("workout-item-machine-chip-i1")).toBeNull();
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    fireEvent.click(screen.getByText("Zmień maszynę"));
    expect(screen.getByText("Na której maszynie?")).toBeTruthy();
  });

  it("the chip names the machine and its gym, plus 'jak zwykle', and opens the sheet", () => {
    render(card({ machine: baseView({ label: "Brama szeroka · Dom", usualRatio: true }) }));
    const chip = screen.getByTestId("workout-item-machine-chip-i1");
    expect(chip.textContent).toBe("Brama szeroka · Dom · jak zwykle");
    fireEvent.click(chip);
    expect(screen.getByText("Na której maszynie?")).toBeTruthy();
  });

  it("picking a machine in the sheet stores it on the item; a new one is added and picked", async () => {
    const onClose = vi.fn();
    const { unmount } = render(<MachineSheet isOpen onClose={onClose} itemId="i1" view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-choice-m:gate"));
    expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "gate", usualRatio: false });
    expect(onClose).toHaveBeenCalled();
    unmount();

    render(<MachineSheet isOpen onClose={onClose} itemId="i1" view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-add"));
    fireEvent.change(screen.getByPlaceholderText("np. Brama szeroka"), { target: { value: "Brama wąska" } });
    fireEvent.click(screen.getByTestId("machine-add-save"));
    await waitFor(() => expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "new", usualRatio: false }));
    expect(addGymMachine).toHaveBeenCalledWith({ gymId: "home", name: "Brama wąska" });
  });

  it("without a gym the sheet says how to add a machine instead of hiding it", () => {
    render(<MachineSheet isOpen onClose={noop} itemId="i1" view={baseView({ gymId: null })} />);
    expect(screen.getByText("Wybierz siłownię treningu, żeby dodać maszynę.")).toBeTruthy();
    expect(screen.queryByTestId("machine-add")).toBeNull();
  });

  it("delete asks inline with the machine's name", () => {
    render(<MachineSheet isOpen onClose={noop} itemId="i1" view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-delete-gate"));
    expect(screen.getByText("Usunąć maszynę „Brama szeroka”? Treningi na niej wrócą do standardowej.")).toBeTruthy();
  });

  it("'Wpisz 22,5 kg' of a sure hint fills the draft weight; 'Inne — dobiorę' hides the hint for good", () => {
    const sure = baseView({ setup: "m:gate", gymMachineId: "gate", hint: { kind: "sure", weight: 22.5 }, referenceWeight: 45, referenceLabel: "Standardowa · Dom" });
    render(card({ machine: sure }));
    expect(screen.getByText("Na tej maszynie to ok. 22,5 kg — tyle co Twoje 45 kg na Standardowa · Dom.")).toBeTruthy();
    fireEvent.click(screen.getByText("Wpisz 22,5 kg"));
    expect(screen.getByDisplayValue(/^22[.,]5$/)).toBeTruthy();
    cleanup();

    render(card({ machine: baseView({ hint: { kind: "unknown" } }) }));
    fireEvent.click(screen.getByText("Inne — dobiorę"));
    expect(screen.queryByTestId("workout-item-machine-hint-i1")).toBeNull();
    cleanup();
    render(card({ machine: baseView({ hint: { kind: "unknown" } }) }));
    expect(screen.queryByTestId("workout-item-machine-hint-i1")).toBeNull();
  });

  it("on a setup without own previous sets the all-machine stats neither pre-fill nor show 'Ostatnio'; a sure hint gives the weight", () => {
    render(card({ stats, previousSets: [], machine: baseView({ setup: "m:gate", gymMachineId: "gate" }) }));
    expect(screen.queryByText("Ostatnio:")).toBeNull();
    expect(screen.getByText("Rekord:")).toBeTruthy();
    // The draft opens pre-filled: 0 kg × 1, not the other machine's 80 kg × 8.
    expect(screen.getByDisplayValue("0")).toBeTruthy();
    expect(screen.getByDisplayValue("1")).toBeTruthy();
    cleanup();

    render(card({ stats, previousSets: [], machine: baseView({ setup: "m:gate", gymMachineId: "gate", hint: { kind: "sure", weight: 40 } }) }));
    expect(screen.getByDisplayValue("40")).toBeTruthy();
    expect(screen.getByDisplayValue("8")).toBeTruthy();
  });

  it("asks 'Zmieniłeś maszynę?' once per item after a far heavier set", () => {
    const machine = baseView({ lastBest: 50 });
    const { rerender } = render(card({ machine }));
    expect(screen.queryByText("Zmieniłeś maszynę?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10)] }) })));
    expect(screen.getByText("Zmieniłeś maszynę?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("jump-same"));
    expect(screen.queryByText("Zmieniłeś maszynę?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10), set(85, 10, 2)] }) })));
    expect(screen.queryByText("Zmieniłeś maszynę?")).toBeNull();
  });

  it("undoing a set delete brings the set back without asking", () => {
    const machine = baseView({ lastBest: 50 });
    const heavy = cableItem("i1", { sets: [set(40, 10), set(80, 10, 2)] });
    const { rerender } = render(card({ machine, item: heavy }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(40, 10)] }) })));
    act(() => rerender(card({ machine, item: heavy })));
    expect(screen.queryByText("Zmieniłeś maszynę?")).toBeNull();
  });

  it("far lighter asks only after the second light set", () => {
    const machine = baseView({ lastBest: 100 });
    const { rerender } = render(card({ machine }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10)] }) })));
    expect(screen.queryByText("Zmieniłeś maszynę?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10), set(30, 10, 2)] }) })));
    expect(screen.getByText("Zmieniłeś maszynę?")).toBeTruthy();
  });
});
