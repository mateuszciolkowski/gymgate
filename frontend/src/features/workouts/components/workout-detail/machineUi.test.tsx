// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ExerciseStats, Workout, WorkoutItem } from "@/types/workout";
import { exerciseMachines, machineContext, type ItemMachineView } from "@/utils/machineSetups";
import { MachineSheet } from "./MachineSheet";
import { WorkoutItemCard } from "./WorkoutItemCard";

const setItemMachine = vi.fn(() => Promise.resolve());
vi.mock("@/contexts/data", () => ({ useData: () => ({ setItemMachine, workouts: [], exercises: [] }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/utils/gyms", () => ({ useGyms: () => [] }));
const addGymMachine = vi.fn(async (input: { gymId: string; name: string; ordinary?: boolean; station?: string | null }) => ({ id: "new", ...input }));
vi.mock("@/utils/gymMachines", () => ({ addGymMachine: (input: { gymId: string; name: string }) => addGymMachine(input), useGymMachines: () => [] }));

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
    expect(view).toMatchObject({ showChip: false, hint: null, label: "Brama · Dom", lastBest: expect.any(Number) });
  });

  it("the chip shows once the gym has machines; a free-weight exercise has no view at all", () => {
    const ctx = context(cableItem("i1"), [workout("a", day(7), cableItem("a", { sets: [set(40)] }))]);
    expect(ctx.items.get("i1")?.showChip).toBe(true);
    expect(ctx.items.get("i1")?.choices.map((c) => c.label)).toEqual(["Brama · Dom", "Brama szeroka · Dom"]);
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

  it("newSetup: only the first session on a setup while another one has history (#332)", () => {
    const history = [workout("a", day(7), cableItem("a", { sets: [set(40)] }))];
    expect(context(cableItem("i1", { gymMachineId: "gate" }), history).items.get("i1")!.newSetup).toBe(true);
    expect(context(cableItem("i1"), history).items.get("i1")!.newSetup).toBe(false);
    // same as usual counts as the reference setup
    expect(context(cableItem("i1", { gymMachineId: "gate", usualRatio: true }), history).items.get("i1")!.newSetup).toBe(false);
    // no history at all: nothing to compare with
    expect(context(cableItem("i1", { gymMachineId: "gate" }), []).items.get("i1")!.newSetup).toBe(false);
    // the second session on the machine is no longer new
    const both = [...history, workout("b", day(3), cableItem("b", { gymMachineId: "gate", sets: [set(20)] }))];
    expect(context(cableItem("i1", { gymMachineId: "gate" }), both).items.get("i1")!.newSetup).toBe(false);
  });

  it("a deleted machine counts as the standard one", () => {
    const view = context(cableItem("i1", { gymMachineId: "gone" }), []).items.get("i1")!;
    expect(view).toMatchObject({ setup: "g:home", gymMachineId: null, label: "Brama · Dom" });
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
    label: "Brama · Dom",
    showChip: true,
    choices: [
      { key: "g:home", gymMachineId: null, label: "Brama · Dom", name: null, rowId: null, thumb: null },
      { key: "m:gate", gymMachineId: "gate", label: "Brama szeroka · Dom", name: "Brama szeroka", rowId: "gate", thumb: null },
    ],
    gymId: "home",
    canUsual: false,
    hint: null,
    referenceWeight: null,
    referenceLabel: "",
    lastBest: null,
    referenceLevel: null,
    newSetup: false,
    chain: null,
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

  it("the menu offers 'Wybierz maszynę' with the current machine only for a machine-type exercise", () => {
    const { unmount } = render(card());
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.queryByText("Wybierz maszynę")).toBeNull();
    unmount();
    render(card({ machine: baseView({ showChip: false }) }));
    expect(screen.queryByTestId("workout-item-machine-chip-i1")).toBeNull();
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.getByText("Brama · Dom")).toBeTruthy();
    fireEvent.click(screen.getByText("Wybierz maszynę"));
    expect(screen.getByText("Na której maszynie?")).toBeTruthy();
  });

  it("the standard machine has no chip on the card (#332); a named one shows a label that is no button", () => {
    const { unmount } = render(card({ machine: baseView() }));
    expect(screen.queryByTestId("workout-item-machine-chip-i1")).toBeNull();
    unmount();
    render(card({ machine: baseView({ label: "Brama szeroka · Dom", gymMachineId: "gate", usualRatio: true }) }));
    const chip = screen.getByTestId("workout-item-machine-chip-i1");
    expect(chip.textContent).toBe("Brama szeroka · Dom");
    fireEvent.click(chip);
    expect(screen.queryByText("Na której maszynie?")).toBeNull();
  });

  it("'Dodaj notatkę' / 'Edytuj notatkę' live in the menu and save through the same handler (#334)", () => {
    const onUpdateExerciseNotes = vi.fn(() => Promise.resolve());
    const { unmount } = render(card({ onUpdateExerciseNotes }));
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    fireEvent.click(screen.getByText("Dodaj notatkę"));
    expect(screen.getByPlaceholderText("Wpisz notatkę…")).toBeTruthy();
    unmount();

    render(card({ item: cableItem("i1", { notes: "stara" }), onUpdateExerciseNotes }));
    expect(screen.queryByText("Notatki")).toBeNull();
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    fireEvent.click(screen.getByText("Edytuj notatkę"));
    const input = screen.getByPlaceholderText("Wpisz notatkę…") as HTMLTextAreaElement;
    expect(input.value).toBe("stara");
    fireEvent.change(input, { target: { value: "  nowa " } });
    fireEvent.click(screen.getByText("Zapisz notatkę"));
    expect(onUpdateExerciseNotes).toHaveBeenCalledWith("i1", "nowa");
  });

  it("a completed workout has no note entry in the menu", () => {
    render(card({ isCompleted: true, item: cableItem("i1", { notes: "x" }) }));
    expect(screen.queryByTestId("workout-item-more-i1")).toBeNull();
    expect(screen.getByText("x")).toBeTruthy();
  });

  it("the first logged set of a first session on a new machine is the 'Punkt wyjścia' (#332)", () => {
    const withSets = cableItem("i1", { sets: [set(30, 10, 1), set(35, 8, 2)] });
    const { unmount } = render(card({ item: withSets, machine: baseView({ newSetup: true }) }));
    expect(screen.getAllByText("Punkt wyjścia")).toHaveLength(1);
    unmount();
    render(card({ item: withSets, machine: baseView() }));
    expect(screen.queryByText("Punkt wyjścia")).toBeNull();
  });

  it("picking a machine in the sheet stores it on the item; a new one is added and picked", async () => {
    const onClose = vi.fn();
    const { unmount } = render(<MachineSheet isOpen onClose={onClose} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-choice-m:gate"));
    expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "gate", usualRatio: false });
    expect(onClose).toHaveBeenCalled();
    unmount();

    render(<MachineSheet isOpen onClose={onClose} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-add"));
    fireEvent.change(screen.getByTestId("machine-name"), { target: { value: "Brama wąska" } });
    fireEvent.change(screen.getByTestId("machine-old-name"), { target: { value: "Stara" } });
    fireEvent.click(screen.getByTestId("machine-add-save"));
    await waitFor(() => expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "new", usualRatio: false }));
    expect(addGymMachine.mock.calls).toEqual([
      [{ gymId: "home", name: "Brama wąska", station: "cable" }],
      [{ gymId: "home", name: "Stara", ordinary: true, station: "cable" }],
    ]);
  });

  it("asks in plain words whether the weights are the same, and says what the answer does (#386, ADR 165)", () => {
    const { unmount } = render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView({ canUsual: true, usualRatio: false })} />);
    expect(screen.getByText("Czy ciężary są tu takie same jak na maszynie, na której ćwiczysz najczęściej?")).toBeTruthy();
    expect(screen.getByTestId("machine-same-hint").textContent).toMatch(/osobno/);
    fireEvent.click(screen.getByTestId("machine-same-yes"));
    expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: null, usualRatio: true });
    unmount();
    render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView({ canUsual: true, usualRatio: true })} />);
    expect(screen.getByTestId("machine-same-hint").textContent).toMatch(/pokazujemy razem/);
  });

  it("without a gym the sheet says how to add a machine instead of hiding it", () => {
    render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView({ gymId: null })} />);
    expect(screen.getByText("Wybierz siłownię treningu, żeby dodać maszynę.")).toBeTruthy();
    expect(screen.queryByTestId("machine-add")).toBeNull();
  });

  it("the pencil opens the machine to name it, add a photo or delete it", () => {
    render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView()} />);
    fireEvent.click(screen.getByTestId("machine-edit-g:home"));
    expect(screen.getByTestId("machine-modal")).toBeTruthy();
    expect(screen.getByText("Nazwij")).toBeTruthy();
    expect(screen.queryByText("Na której maszynie?")).toBeNull();
  });

  const sure = () => baseView({ setup: "m:gate", gymMachineId: "gate", canUsual: true, hint: { kind: "sure", weight: 22.5 }, referenceWeight: 45, referenceLabel: "Brama · Dom" });
  const withStats = { stats, previousSets: [] };
  const dialog = () => screen.queryByText("Inna maszyna niż ostatnio");

  it("a machine with a hint asks once, right after the exercise is added (#333)", () => {
    render(card({ ...withStats, machine: sure() }));
    expect(dialog()).toBeTruthy();
    expect(screen.getByText("Czy 45 kg jest tu tak samo ciężkie jak na maszynie „Brama · Dom”?")).toBeTruthy();
    expect(screen.getByText("Nie, przelicz na ok. 22,5 kg")).toBeTruthy();
    expect(screen.getByText("Tak, tak samo")).toBeTruthy();
    expect(screen.getByText("Nie, wpiszę inny ciężar")).toBeTruthy();
  });

  it("'Przelicz' makes the converted weight the 'Powtórz' values; the question does not come back for the item, but does for a re-added one", () => {
    const { unmount } = render(card({ ...withStats, machine: sure() }));
    fireEvent.click(screen.getByText("Nie, przelicz na ok. 22,5 kg"));
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 22,5 kg × 8");
    unmount();
    // The same item again (undo of a delete, reload): no dialog. A re-added exercise has a new id: the dialog is back.
    const again = render(card({ ...withStats, machine: sure() }));
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("set-choice-last").textContent).toContain("22,5");
    again.unmount();
    render(card({ ...withStats, item: cableItem("i2"), machine: sure() }));
    expect(dialog()).toBeTruthy();
  });

  it("'Wpiszę inny ciężar' and closing the dialog: only 'Wpisz wynik' on the first set, the editor opens with the reps and an empty weight; the second set has its choices", () => {
    const { unmount } = render(card({ ...withStats, machine: sure() }));
    fireEvent.click(screen.getByText("Nie, wpiszę inny ciężar"));
    expect(dialog()).toBeNull();
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("");
    expect(screen.getByDisplayValue("8")).toBeTruthy();
    unmount();
    localStorage.clear();

    const closed = render(card({ ...withStats, machine: sure() }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(dialog()).toBeNull();
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    closed.unmount();
    localStorage.clear();

    const second = render(card({ ...withStats, machine: sure() }));
    fireEvent.click(screen.getByText("Nie, wpiszę inny ciężar"));
    second.rerender(card({ ...withStats, item: cableItem("i1", { sets: [set(30, 9)] }), machine: sure() }));
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 30 kg × 9");
  });

  it("a first set far off the range brings a corrected weight, with the suggestions switched on (#659)", () => {
    const heavy = cableItem("i1", { sets: [set(100, 4)] });
    const { unmount } = render(card({ ...withStats, item: heavy, machine: sure() }));
    expect(screen.queryByText("Tu jest ciężej, weź mniej")).toBeNull();
    unmount();
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { [heavy.exerciseId]: { repMin: 8, repMax: 12 } } }));
    const on = render(card({ ...withStats, item: heavy, machine: sure() }));
    expect(screen.getByText("Tu jest ciężej, weź mniej")).toBeTruthy();
    expect(screen.getByTestId("set-choice-suggested").textContent).toContain("80 kg × 10");
    on.unmount();
    // A machine with its own recent history has no hint: the usual rules apply.
    render(card({ ...withStats, item: heavy, machine: baseView() }));
    expect(screen.queryByText("Tu jest ciężej, weź mniej")).toBeNull();
  });

  it("'Tak, tak samo' stores it on the item; only offered when it makes sense", () => {
    const { unmount } = render(card({ ...withStats, machine: sure() }));
    fireEvent.click(screen.getByText("Tak, tak samo"));
    expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "gate", usualRatio: true });
    expect(dialog()).toBeNull();
    unmount();
    localStorage.clear();

    render(card({ ...withStats, machine: { ...sure(), canUsual: false } }));
    expect(screen.queryByText("Tak, tak samo")).toBeNull();
  });

  it("at another branch of the chain the card asks 'Ta sama maszyna?' instead of the dialog (#658, ADR 155)", () => {
    const branch = () => baseView({ setup: "g:b", canUsual: true, newSetup: true, hint: { kind: "unknown" }, referenceWeight: 40, chain: { from: "Just Gym, Piotrkowska 3", weight: 40, same: { gymMachineId: null, usualRatio: true } } });
    render(card({ machine: branch() }));
    expect(screen.getByText("Just Gym, Piotrkowska 3: ostatnio 40 kg")).toBeTruthy();
    expect(screen.queryByText("Inna maszyna niż ostatnio")).toBeNull();
    expect(screen.queryByTestId("set-choice-own")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tak" }));
    expect(setItemMachine).toHaveBeenCalledExactlyOnceWith("i1", { gymMachineId: null, usualRatio: true });
    expect(screen.queryByText("Ta sama maszyna?")).toBeNull();
    cleanup();
    localStorage.clear();
    vi.clearAllMocks();
    render(card({ machine: branch() }));
    fireEvent.click(screen.getByRole("button", { name: "Nie, inna" }));
    expect(setItemMachine).not.toHaveBeenCalled();
    expect(screen.queryByText("Ta sama maszyna?")).toBeNull();
    expect(screen.getByText("Wpisz wynik")).toBeTruthy();
  });

  it("a rough hint converts to its low end; an unknown one only offers 'Tak' and 'Wpiszę inny ciężar'", () => {
    const { unmount } = render(card({ ...withStats, machine: baseView({ canUsual: true, hint: { kind: "rough", min: 20, max: 25 }, referenceWeight: 45, referenceLabel: "Brama · Dom" }) }));
    fireEvent.click(screen.getByText("Nie, przelicz na ok. 20-25 kg"));
    expect(screen.getByTestId("set-choice-last").textContent).toContain("20");
    unmount();
    localStorage.clear();

    render(card({ ...withStats, machine: baseView({ canUsual: true, hint: { kind: "unknown" } }) }));
    expect(screen.getByText("Czy ciężary są tu takie same jak na maszynie, na której ćwiczysz najczęściej?")).toBeTruthy();
    expect(screen.queryByText(/przelicz/)).toBeNull();
    expect(screen.getByText("Tak, tak samo")).toBeTruthy();
    fireEvent.click(screen.getByText("Nie, wpiszę inny ciężar"));
    expect(dialog()).toBeNull();
  });

  it("on a setup without own previous sets and without a hint the all-machine stats pre-fill nothing: only 'Wpisz wynik', the menu has no 'Ostatnio'", () => {
    render(card({ stats, previousSets: [], machine: baseView({ setup: "m:gate", gymMachineId: "gate" }) }));
    expect(dialog()).toBeNull();
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.getByTestId("workout-item-info-i1").textContent).toBe("Rekord: 90 kg × 5");
  });

  it("asks 'To inna maszyna?' once per item after a far heavier set", () => {
    const machine = baseView({ lastBest: 50 });
    const { rerender } = render(card({ machine }));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10)] }) })));
    expect(screen.getByText("To inna maszyna?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("jump-same"));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10), set(85, 10, 2)] }) })));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
  });

  it("undoing a set delete brings the set back without asking", () => {
    const machine = baseView({ lastBest: 50 });
    const heavy = cableItem("i1", { sets: [set(40, 10), set(80, 10, 2)] });
    const { rerender } = render(card({ machine, item: heavy }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(40, 10)] }) })));
    act(() => rerender(card({ machine, item: heavy })));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
  });

  it("far lighter asks only after the second light set", () => {
    const machine = baseView({ lastBest: 100 });
    const { rerender } = render(card({ machine }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10)] }) })));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10), set(30, 10, 2)] }) })));
    expect(screen.getByText("To inna maszyna?")).toBeTruthy();
  });
});
