// @vitest-environment jsdom
import { subscribeToast } from "@/utils/toast";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ExerciseStats, Workout, WorkoutItem } from "@/types/workout";
import { exerciseMachines, machineContext, type ItemMachineView } from "@/utils/machineSetups";
import { DefaultMachine } from "@/features/machines/DefaultMachine";
import { choiceName } from "@/utils/machineSetups";
import { MachineSheet } from "./MachineSheet";
import { WorkoutItemCard } from "./WorkoutItemCard";

const setItemMachine = vi.fn(() => Promise.resolve());
const world = vi.hoisted(() => ({ workouts: [] as unknown[], ready: [] as unknown[], rows: [] as unknown[] }));
const nameByReady = vi.fn(async (): Promise<unknown[]> => []);
const keepUnnamed = vi.fn();
const loadBrandMachines = vi.fn(async (): Promise<unknown[]> => []);
const updateGymMachine = vi.fn(async () => {});
vi.mock("@/contexts/data", () => ({ useData: () => ({ setItemMachine, workouts: world.workouts, exercises: [{ id: "e1", name: "Wyciąg", equipment: "CABLE" }] }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/utils/gyms", () => ({ useGyms: () => [] }));
const addGymMachine = vi.fn(async (input: { gymId: string; name: string; ordinary?: boolean; station?: string | null }) => ({ id: "new", ...input }));
vi.mock("@/utils/gymMachines", () => ({ addGymMachine: (input: { gymId: string; name: string }) => addGymMachine(input), useGymMachines: () => world.rows, updateGymMachine: (...a: unknown[]) => updateGymMachine(...(a as [])), nameByReady: (...a: unknown[]) => nameByReady(...(a as [])), loadReadyMachines: async () => world.ready, keepUnnamed: (...a: unknown[]) => keepUnnamed(...(a as [])), loadBrandMachines: (...a: unknown[]) => loadBrandMachines(...(a as [])) }));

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

  it("a machine with own results gives no hint, also when the last one was long ago (ADR 166)", () => {
    const history = [...learned, workout("last", day(5), cableItem("last", { sets: [set(45, 10)] }))];
    const view = context(cableItem("i1", { gymMachineId: "gate" }), history).items.get("i1")!;
    expect(view.ratios.setups["m:gate"]?.status).toBe("sure");
    expect(view.hint).toBeNull();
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
    reference: null,
    referencePlace: "tam, gdzie ćwiczysz najczęściej",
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
    render(card({ machine: baseView({ setup: "m:gate", label: "Brama szeroka · Dom", gymMachineId: "gate", usualRatio: true }) }));
    const chip = screen.getByTestId("workout-item-machine-chip-i1");
    expect(chip.textContent).toBe("Brama szeroka");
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
    fireEvent.click(screen.getByTestId("machine-add-save"));
    await waitFor(() => expect(setItemMachine).toHaveBeenCalledWith("i1", { gymMachineId: "new", usualRatio: false }));
    expect(addGymMachine.mock.calls).toEqual([[{ gymId: "home", name: "Brama wąska", station: "cable" }]]);
  });

  it("the list names a machine without the gym of the workout, one of another branch with it", () => {
    const list = [["Brama", "Dom, Zielona 1"], ["Brama szeroka", "Dom, Zielona 1"], ["Brama", "Dom, Inna 2"]].map(([m, g]) => ({ key: "g:a" as const, gymMachineId: null, label: `${m} · ${g}`, name: null, rowId: null, thumb: null }));
    expect(list.map((ch) => choiceName(list, ch))).toEqual(["Brama", "Brama szeroka", "Brama · Dom, Inna 2"]);
  });

  it("a brand names the new machine, or finds it at another gym (ADR 169)", async () => {
    const sheet = () => render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView({ gymId: "home" })} />);
    const { unmount } = sheet();
    fireEvent.click(screen.getByTestId("machine-add"));
    // A step of its own: the list is gone, the name is there, no brands until the field is touched.
    expect(screen.getByText("Nowa maszyna")).toBeTruthy();
    expect(screen.queryByTestId("machine-choice-m:gate")).toBeNull();
    expect((screen.getByTestId("machine-name") as HTMLInputElement).value).toBe("Brama 2");
    expect(screen.queryByRole("button", { name: "Technogym" })).toBeNull();
    fireEvent.focus(screen.getByTestId("machine-brand"));
    fireEvent.change(screen.getByTestId("machine-brand"), { target: { value: "techno" } });
    fireEvent.click(screen.getByRole("button", { name: "Technogym" }));
    expect((screen.getByTestId("machine-name") as HTMLInputElement).value).toBe("Brama Technogym");
    fireEvent.click(screen.getByTestId("machine-add-save"));
    await waitFor(() => expect(addGymMachine).toHaveBeenLastCalledWith({ gymId: "home", name: "Brama Technogym", station: "cable", brand: "Technogym" }));
    unmount();

    loadBrandMachines.mockResolvedValue([{ id: "far", gymId: "far", name: "Brama podwójna", brand: "Technogym", station: "cable", exerciseIds: [], thumb: "small" }]);
    sheet();
    fireEvent.click(screen.getByTestId("machine-add"));
    fireEvent.focus(screen.getByTestId("machine-brand"));
    fireEvent.click(screen.getByRole("button", { name: "Technogym" }));
    fireEvent.click(await screen.findByTestId("ready-far"));
    expect(loadBrandMachines).toHaveBeenLastCalledWith("home", "Technogym", "cable");
    await waitFor(() => expect(addGymMachine).toHaveBeenLastCalledWith({ gymId: "home", name: "Brama podwójna", exerciseIds: [], brand: "Technogym", sharedId: "far", thumb: "small", station: "cable" }));
    loadBrandMachines.mockResolvedValue([]);
  });

  describe("ready machines (ADR 167)", () => {
    const EXERCISE = { id: "e1", name: "Wyciąg", equipment: "CABLE" };
    const view = () => baseView({ gymId: "home", choices: [{ key: "g:home", gymMachineId: null, label: "Brama · Dom", name: null, rowId: null, thumb: null }] });
    const open = () => render(<MachineSheet isOpen onClose={vi.fn()} exercise={EXERCISE} itemId="i1" view={view()} />);
    const picked = { gymId: "home", name: "Brama przy oknie", station: "cable", exerciseIds: [], sharedId: "r1", thumb: "small" };
    beforeEach(() => {
      world.ready = [{ id: "r1", gymId: "home", name: "Brama przy oknie", station: "cable", exerciseIds: [], thumb: "small" }];
    });
    afterEach(() => {
      world.ready = [];
      world.rows = [];
      world.workouts = [];
    });

    it("nothing extra without them", async () => {
      world.ready = [];
      open();
      await act(async () => {});
      expect(screen.queryByText("Gotowe na tej siłowni")).toBeNull();
      expect(screen.getByTestId("machine-add")).toBeTruthy();
    });

    it("the first one picked at a new gym names the ordinary machine", async () => {
      open();
      fireEvent.click(await screen.findByTestId("ready-r1"));
      await waitFor(() => expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: null, usualRatio: false }));
      expect(addGymMachine).toHaveBeenLastCalledWith({ ...picked, ordinary: true });
    });

    it("another ready one takes the place of a ready one without results, and is one more machine next to one with them (ADR 168)", async () => {
      world.rows = [{ id: "m1", gymId: "home", name: "Brama podwójna", ordinary: true, station: "cable", exerciseIds: [], sharedId: "r9", thumb: null }];
      const named = baseView({ gymId: "home", choices: [{ key: "g:home", gymMachineId: null, label: "Brama podwójna · Dom", name: "Brama podwójna", rowId: "m1", thumb: null }] });
      const { unmount } = render(<MachineSheet isOpen onClose={vi.fn()} exercise={EXERCISE} itemId="i1" view={named} />);
      fireEvent.click(await screen.findByTestId("ready-r1"));
      await waitFor(() => expect(updateGymMachine).toHaveBeenLastCalledWith("m1", { name: "Brama przy oknie", exerciseIds: [], sharedId: "r1", thumb: "small" }));
      expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: null, usualRatio: false });
      unmount();
      world.workouts = [workout("a", day(7), cableItem("a", { sets: [set(40)] }))];
      render(<MachineSheet isOpen onClose={vi.fn()} exercise={EXERCISE} itemId="i1" view={named} />);
      fireEvent.click(await screen.findByTestId("ready-r1"));
      await waitFor(() => expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: "new", usualRatio: false }));
      expect(addGymMachine).toHaveBeenLastCalledWith(picked);
    });

    it("an exercise on a machine without a name takes a ready one by itself (ADR 168)", async () => {
      const { unmount } = render(<DefaultMachine gymId="home" exercise={EXERCISE} onUnsure={noop} />);
      expect(nameByReady).toHaveBeenLastCalledWith("home", EXERCISE, false);
      unmount();
      world.workouts = [workout("a", day(7), cableItem("a", { sets: [set(40)] }))];
      render(<DefaultMachine gymId="home" exercise={EXERCISE} onUnsure={noop} />);
      expect(nameByReady).toHaveBeenLastCalledWith("home", EXERCISE, true);
    });
  });

  it("asks in plain words whether the weights are the same, and says what the answer does (#386, ADR 165)", () => {
    const { unmount } = render(<MachineSheet isOpen onClose={noop} itemId="i1" exercise={{ id: "e1", name: "Face pulls", equipment: "CABLE" }} view={baseView({ canUsual: true, usualRatio: false })} />);
    expect(screen.getByText("Czy ciężary są tu takie same jak tam, gdzie ćwiczysz najczęściej?")).toBeTruthy();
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

  const sure = () => baseView({ setup: "m:gate", gymMachineId: "gate", canUsual: true, hint: { kind: "sure", weight: 22.5 }, referenceWeight: 45, reference: "g:home", referencePlace: "na „Brama · Dom”" });
  const withStats = { stats, previousSets: [] };

  it("a new machine opens no window: one line says what was lifted elsewhere and 'Zacznij od' has the weight that should match (ADR 166)", () => {
    const { unmount } = render(card({ ...withStats, machine: sure() }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("progress-tip").textContent).toBe("Ostatnio na „Brama · Dom”: 45 kg, tu to ok. 22,5 kg");
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Zacznij od 22,5 kg × 8");
    unmount();
    render(card({ ...withStats, item: cableItem("i1", { sets: [set(22.5, 8)] }), machine: sure() }));
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 22,5 kg × 8");
  });

  const unknown = (over: Partial<ItemMachineView> = {}) => baseView({ canUsual: true, hint: { kind: "unknown" }, reference: "g:gym", referenceWeight: 50, referencePlace: "w „Dom”", referenceLevel: 66.7, ...over });

  it("weights not known here: the line only, the editor opens with the reps and an empty weight", () => {
    render(card({ ...withStats, machine: unknown() }));
    expect(screen.getByTestId("progress-tip").textContent).toBe("Ostatnio w „Dom”: 50 kg");
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("");
    expect(screen.getByDisplayValue("8")).toBeTruthy();
  });

  it("asks whether it is as heavy only after a set close to the usual one, once, and the next set does not wait (ADR 166)", () => {
    const title = "Jest tu tak samo ciężko jak w „Dom”?";
    const at = (kg: number) => card({ ...withStats, item: cableItem("i1", { sets: [set(kg, 10)] }), machine: unknown() });
    const far = render(at(30));
    expect(screen.queryByText(title)).toBeNull();
    far.unmount();
    const { unmount } = render(at(50));
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByTestId("set-choice-last")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tak" }));
    expect(setItemMachine).toHaveBeenCalledExactlyOnceWith("i1", { gymMachineId: null, usualRatio: true });
    expect(screen.queryByText(title)).toBeNull();
    unmount();
    render(at(50));
    expect(screen.queryByText(title)).toBeNull();
  });

  it("a wrong 'Tak' corrects itself: far weights are counted apart, with 'Cofnij' (ADR 166)", () => {
    const toasts: { message: string; action?: { label: string; onPress: () => void } }[] = [];
    const stop = subscribeToast((toast) => void (toast && toasts.push(toast)));
    const machine = baseView({ usualRatio: true, canUsual: true, lastBest: 50 });
    const { rerender } = render(card({ machine }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(60, 10)] }) })));
    expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: null, usualRatio: false });
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    expect(toasts[0]).toMatchObject({ message: "Ciężar jest tu inny, więc liczę tę maszynę osobno", action: { label: "Cofnij" } });
    act(() => toasts[0]!.action!.onPress());
    expect(setItemMachine).toHaveBeenLastCalledWith("i1", { gymMachineId: null, usualRatio: true });
    stop();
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

  it("at another branch of the chain the card asks 'Ta sama maszyna?' instead of the dialog (#658, ADR 155)", () => {
    const branch = () => baseView({ setup: "g:b", canUsual: true, newSetup: true, hint: { kind: "unknown" }, referenceWeight: 40, chain: { from: "Just Gym, Piotrkowska 3", weight: 40, same: { gymMachineId: null, usualRatio: true } } });
    render(card({ machine: branch() }));
    expect(screen.getByText("Just Gym, Piotrkowska 3: ostatnio 40 kg")).toBeTruthy();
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

  it("on a setup without own previous sets and without a hint the all-machine stats pre-fill nothing: only 'Wpisz wynik', the menu has no 'Ostatnio'", () => {
    render(card({ stats, previousSets: [], machine: baseView({ setup: "m:gate", gymMachineId: "gate" }) }));
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByTestId("workout-item-more-i1"));
    expect(screen.getByTestId("workout-item-info-i1").textContent).toBe("Rekord: 90 kg × 5");
  });

  // 2.2 times more than last time: probably pounds.
  const POUNDS = "Funty czy inna maszyna?";
  const JUMPED = "Inny ciężar niż ostatnio. Inna maszyna?";
  const MAYBE = ["r1", "r2"].map((id) => ({ id, gymId: "home", name: id, station: "cable", exerciseIds: [], thumb: "small" }));

  it("several ready machines and own results: a line that can be ignored, gone after the first set (ADR 169)", async () => {
    nameByReady.mockResolvedValue(MAYBE);
    const machine = baseView({ gymId: "home", choices: [{ key: "g:home", gymMachineId: null, label: "Ta sama co zwykle", name: null, rowId: null, thumb: null }] });
    const { rerender } = render(card({ machine }));
    fireEvent.click(await screen.findByText("Która to maszyna?"));
    expect(screen.getByText("Na której maszynie?")).toBeTruthy();
    expect(keepUnnamed).not.toHaveBeenCalled();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(40, 10)] }) })));
    expect(screen.queryByText("Która to maszyna?")).toBeNull();
    expect(keepUnnamed).toHaveBeenCalledWith("home", "cable");
    nameByReady.mockResolvedValue([]);
  });

  it("a far heavier set puts one quiet line on the card, never a window (ADR 169)", () => {
    const machine = baseView({ lastBest: 50 });
    const { rerender } = render(card({ machine }));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10)] }) })));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByText(POUNDS));
    expect(screen.getByText("To inna maszyna?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("jump-same"));
    expect(screen.queryByText(POUNDS)).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(80, 10), set(85, 10, 2)] }) })));
    expect(screen.queryByText(POUNDS)).toBeNull();
  });

  it("undoing a set delete brings the set back without asking", () => {
    const machine = baseView({ lastBest: 50 });
    const heavy = cableItem("i1", { sets: [set(40, 10), set(80, 10, 2)] });
    const { rerender } = render(card({ machine, item: heavy }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(40, 10)] }) })));
    act(() => rerender(card({ machine, item: heavy })));
    expect(screen.queryByText(JUMPED)).toBeNull();
  });

  it("far lighter asks only after the second light set", () => {
    const machine = baseView({ lastBest: 100 });
    const { rerender } = render(card({ machine }));
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10)] }) })));
    expect(screen.queryByText(JUMPED)).toBeNull();
    act(() => rerender(card({ machine, item: cableItem("i1", { sets: [set(30, 10), set(30, 10, 2)] }) })));
    expect(screen.getByText(JUMPED)).toBeTruthy();
  });
});
