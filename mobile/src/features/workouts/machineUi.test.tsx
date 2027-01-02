import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { useState } from "react";
import { Text } from "react-native";
import { addItem, addSet, completeWorkout, createGym, createMachine, createWorkout, deleteMachine, setItemMachine, getActiveWorkout, getStatsMap, listMachines, updateMachine, requireItem, setDefaultGym } from "@/db/repositories";
import { exercises } from "@/db/schema";
import { eq } from "drizzle-orm";
import { buildGuide, readPrevious } from "@/features/liveActivity/useLiveActivity";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import type { Workout, WorkoutItem } from "@/domain/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { subscribeToast, type Toast } from "@/ui/toast";
import { exerciseMachines, machineContext, statsForDefaults, type ItemMachineView } from "@/domain/machineSetups";
import { machineKeyOf } from "./machineContext";
import { DefaultMachine } from "@/features/machines/DefaultMachine";
import { choiceName } from "@/domain/machineSetups";
import { MachineSheet } from "./MachineSheet";
import { WorkoutItemCard } from "./WorkoutItemCard";

jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));
let mockWorld: { db: Db; ctx: Ctx };
let mockReady: { id: string; gymId: string; name: string; brand?: string; station: string; exerciseIds: string[]; thumb: null }[] | null = null;
const mockSession = { session: { api: { get: async (url: string) => ({ data: url.includes("gym-photos") ? null : mockReady }) } } };
jest.mock("@/providers", () => ({
  useAction: () => (fn: (ctx: Ctx) => unknown) => fn(mockWorld.ctx),
  useDb: () => ({ db: mockWorld.db }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.db),
  useSession: () => mockSession,
  useSync: () => ({ engine: null }),
}));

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

const PULLS = { id: "00000000-0000-4000-8000-0000000000e1", name: "Face pulls", equipment: "CABLE" };

describe("machine UI in the workout (#304)", () => {
  let flags: Map<string, string>;
  beforeEach(() => {
    mockWorld = setupWorld();
    flags = new Map();
    setProgressionStore({ getItemSync: (k) => flags.get(k) ?? null, setItemSync: (k, v) => void flags.set(k, v) });
  });
  afterEach(() => setProgressionStore(null));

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
  const card = (over: object = {}) => ({
    item: cableItem("i1"),
    number: 1,
    canEdit: true,
    isExpanded: true,
    onToggle: jest.fn(),
    onAddSet: jest.fn(),
    onUpdateSet: jest.fn(),
    onDeleteSet: jest.fn(),
    onDeleteItem: jest.fn(),
    onUpdateNotes: jest.fn(),
    ...over,
  });

  it("the menu offers 'Wybierz maszynę' with the current machine only for a machine-type exercise", async () => {
    const { unmount } = await renderThemed(<WorkoutItemCard {...card()} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.queryByText(/Wybierz maszynę/)).toBeNull();
    await unmount();
    await renderThemed(<WorkoutItemCard {...card({ machine: baseView({ showChip: false }) })} />);
    expect(screen.queryByTestId("item-machine-chip-1")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-machine-1")).toHaveTextContent("Wybierz maszynęBrama");
  });

  it("the standard machine has no chip (#332); a named one shows a label that is no button", async () => {
    const { unmount } = await renderThemed(<WorkoutItemCard {...card({ machine: baseView() })} />);
    expect(screen.queryByTestId("item-machine-chip-1")).toBeNull();
    await unmount();
    await renderThemed(<WorkoutItemCard {...card({ machine: baseView({ setup: "m:gate", label: "Brama szeroka · Dom", gymMachineId: "gate", usualRatio: true }) })} />);
    expect(screen.getByTestId("item-machine-chip-1")).toHaveTextContent("Brama szeroka");
  });

  it("the first logged set of a first session on a new machine is the 'Punkt wyjścia' (#332)", async () => {
    const withSets = cableItem("i1", { sets: [set(30, 10, 1), set(35, 8, 2)] });
    const { unmount } = await renderThemed(<WorkoutItemCard {...card({ item: withSets, machine: baseView({ newSetup: true }) })} />);
    expect(screen.getAllByText("Punkt wyjścia")).toHaveLength(1);
    await unmount();
    await renderThemed(<WorkoutItemCard {...card({ item: withSets, machine: baseView() })} />);
    expect(screen.queryByText("Punkt wyjścia")).toBeNull();
  });

  it("picking a machine in the sheet stores it on the item; a new one is added and picked", async () => {
    const { ctx, db } = mockWorld;
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wyciąg");
    const gym = createGym(ctx, { name: "Dom" });
    const m = createMachine(ctx, { gymId: gym.id, name: "Brama szeroka" });
    const item = addItem(ctx, createWorkout(ctx, { gymId: gym.id }).id, "00000000-0000-4000-8000-0000000000e1");
    const view = baseView({ gymId: gym.id, choices: [{ key: `g:${gym.id}`, gymMachineId: null, label: "Brama · Dom", name: null, rowId: null, thumb: null }, { key: `m:${m.id}`, gymMachineId: m.id, label: "Brama szeroka · Dom", name: "Brama szeroka", rowId: m.id, thumb: null }] });
    const onClose = jest.fn();
    await renderThemed(<MachineSheet isOpen onClose={onClose} exercise={PULLS} itemId={item.id} view={view} />);
    expect(screen.getByText("Na której maszynie?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`machine-choice-m:${m.id}`));
    expect(requireItem(db, item.id)).toMatchObject({ gymMachineId: m.id, usualRatio: false });
    expect(onClose).toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId("machine-add"));
    await fireEvent.changeText(screen.getByTestId("machine-name"), "Atlas");
    await fireEvent.press(screen.getByTestId("machine-add-save"));
    expect(listMachines(db).map((x) => [x.name, x.ordinary, x.station])).toEqual(expect.arrayContaining([["Atlas", false, "cable"]]));
    expect(requireItem(db, item.id).gymMachineId).not.toBe(m.id);
    expect(requireItem(db, item.id).gymMachineId).not.toBeNull();
  }, 15000);

  it("the list names a machine without the gym of the workout, one of another branch with it", () => {
    const list = [["Brama", "Dom, Zielona 1"], ["Brama szeroka", "Dom, Zielona 1"], ["Brama", "Dom, Inna 2"]].map(([m, g]) => ({ key: "g:a" as const, gymMachineId: null, label: `${m} · ${g}`, name: null, rowId: null, thumb: null }));
    expect(list.map((ch) => choiceName(list, ch))).toEqual(["Brama", "Brama szeroka", "Brama · Dom, Inna 2"]);
  });

  it("a brand names the new machine, or finds it at another gym (ADR 169)", async () => {
    const { ctx, db } = mockWorld;
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wyciąg");
    const gym = createGym(ctx, { name: "Dom" });
    const item = addItem(ctx, createWorkout(ctx, { gymId: gym.id }).id, "00000000-0000-4000-8000-0000000000e1");
    const view = baseView({ gymId: gym.id, choices: [] });
    await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={PULLS} itemId={item.id} view={view} />);
    await fireEvent.press(screen.getByTestId("machine-add"));
    await fireEvent(screen.getByTestId("machine-brand"), "focus");
    await fireEvent.press(screen.getByTestId("machine-brand-Technogym"));
    expect(screen.getByTestId("machine-name").props.value).toBe("Brama Technogym");
    await fireEvent.press(screen.getByTestId("machine-add-save"));
    expect(listMachines(db)).toMatchObject([{ name: "Brama Technogym", brand: "Technogym" }]);
    mockReady = [{ id: "00000000-0000-4000-8000-0000000000b1", gymId: "far", name: "Brama podwójna", brand: "Matrix", station: "cable", exerciseIds: [], thumb: null }];
    await fireEvent.press(screen.getByTestId("machine-add"));
    await fireEvent(screen.getByTestId("machine-brand"), "focus");
    await fireEvent.press(screen.getByTestId("machine-brand-Matrix"));
    await fireEvent.press(await screen.findByTestId("ready-00000000-0000-4000-8000-0000000000b1"));
    expect(listMachines(db).find((m) => m.brand === "Matrix")).toMatchObject({ gymId: gym.id, name: "Brama podwójna", sharedId: "00000000-0000-4000-8000-0000000000b1" });
    mockReady = null;
  }, 15000);

  it("several ready machines and own results: a line that can be ignored (ADR 169)", async () => {
    const { ctx, db } = mockWorld;
    const e1 = "00000000-0000-4000-8000-0000000000e1";
    seedExercise(db, e1, "Wyciąg");
    db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, e1)).run();
    const gym = createGym(ctx, { name: "Dom" });
    const old = createWorkout(ctx, { gymId: gym.id });
    addSet(ctx, addItem(ctx, old.id, e1).id, { weight: 40, repetitions: 10 });
    completeWorkout(ctx, old.id, 100);
    mockReady = ["c1", "c2"].map((n) => ({ id: `00000000-0000-4000-8000-0000000000${n}`, gymId: gym.id, name: n, station: "cable", exerciseIds: [], thumb: null }));
    const unsure = jest.fn();
    await renderThemed(<DefaultMachine gymId={gym.id} exercise={{ id: e1, name: "Wyciąg", equipment: "CABLE" }} onUnsure={unsure} />);
    await waitFor(() => expect(unsure).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ name: "c1" }), expect.objectContaining({ name: "c2" })])));
    expect(listMachines(db)).toEqual([]);
    mockReady = null;
  }, 15000);

  it("a ready machine: names the ordinary one by itself or by a tap, and is one more machine next to one with results (ADR 167, 168)", async () => {
    const { db, ctx } = mockWorld;
    const e1 = "00000000-0000-4000-8000-0000000000e1";
    seedExercise(db, e1, "Wyciąg");
    db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, e1)).run();
    const gym = createGym(ctx, { name: "Dom" });
    mockReady = [{ id: "00000000-0000-4000-8000-0000000000a1", gymId: gym.id, name: "Brama przy oknie", station: "cable", exerciseIds: [], thumb: null }];
    const exercise = { id: e1, name: "Wyciąg", equipment: "CABLE" };
    const view = baseView({ gymId: gym.id, choices: [{ key: `g:${gym.id}`, gymMachineId: null, label: "Brama · Dom", name: null, rowId: null, thumb: null }] });
    const first = createWorkout(ctx, { gymId: gym.id });
    const item = addItem(ctx, first.id, e1);
    const { unmount } = await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={exercise} itemId={item.id} view={view} />);
    await fireEvent.press(await screen.findByTestId("ready-00000000-0000-4000-8000-0000000000a1"));
    expect(listMachines(db)).toMatchObject([{ name: "Brama przy oknie", ordinary: true }]);
    expect(requireItem(db, item.id).gymMachineId).toBeNull();
    await unmount();

    // Another one takes the place of the one nobody trained on.
    const [named] = listMachines(db);
    mockReady = [{ ...mockReady![0]!, id: "00000000-0000-4000-8000-0000000000a2", name: "Brama podwójna" }];
    const now = baseView({ gymId: gym.id, choices: [{ key: `g:${gym.id}`, gymMachineId: null, label: "Brama przy oknie · Dom", name: "Brama przy oknie", rowId: named!.id, thumb: null }] });
    const second = await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={exercise} itemId={item.id} view={now} />);
    await fireEvent.press(await screen.findByTestId("ready-00000000-0000-4000-8000-0000000000a2"));
    expect(listMachines(db)).toMatchObject([{ id: named!.id, name: "Brama podwójna" }]);
    await second.unmount();

    addSet(ctx, item.id, { weight: 40, repetitions: 10 });
    completeWorkout(ctx, first.id, 100);
    mockReady = [{ ...mockReady[0]!, id: "00000000-0000-4000-8000-0000000000a3", name: "Nowa brama" }];
    const next = addItem(ctx, createWorkout(ctx, { gymId: gym.id }).id, e1);
    const third = await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={exercise} itemId={next.id} view={now} />);
    await fireEvent.press(await screen.findByTestId("ready-00000000-0000-4000-8000-0000000000a3"));
    const added = listMachines(db).find((m) => m.name === "Nowa brama");
    expect(added).toMatchObject({ ordinary: false });
    expect(requireItem(db, next.id).gymMachineId).toBe(added!.id);
    await third.unmount();

    // By itself: only while the user has no machine here.
    const unsure = jest.fn();
    const auto = await renderThemed(<DefaultMachine gymId={gym.id} exercise={exercise} onUnsure={unsure} />);
    await act(async () => {});
    expect(listMachines(db)).toHaveLength(2);
    await auto.unmount();
    const other = createGym(ctx, { name: "Praca" });
    mockReady = [{ ...mockReady[0]!, gymId: other.id }];
    await renderThemed(<DefaultMachine gymId={other.id} exercise={exercise} onUnsure={unsure} />);
    await waitFor(() => expect(listMachines(db).find((m) => m.gymId === other.id)).toMatchObject({ name: "Nowa brama", ordinary: true }));
    mockReady = null;
  }, 15000);

  it("asks in plain words whether the weights are the same, and says what the answer does (#386, ADR 165)", async () => {
    const { unmount } = await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={PULLS} itemId="i1" view={baseView({ canUsual: true, usualRatio: false })} />);
    expect(screen.getByTestId("machine-same")).toHaveTextContent("Czy ciężary są tu takie same jak tam, gdzie ćwiczysz najczęściej?");
    expect(screen.getByTestId("machine-same-hint")).toHaveTextContent(/osobno/);
    await unmount();
    await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={PULLS} itemId="i1" view={baseView({ canUsual: true, usualRatio: true })} />);
    expect(screen.getByTestId("machine-same-hint")).toHaveTextContent(/pokazujemy razem/);
  });

  it("without a gym the sheet says how to add a machine instead of hiding it", async () => {
    await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={PULLS} itemId="i1" view={baseView({ gymId: null })} />);
    expect(screen.getByText("Wybierz siłownię treningu, żeby dodać maszynę.")).toBeOnTheScreen();
    expect(screen.queryByTestId("machine-add")).toBeNull();
  });

  it("the pencil opens the machine to name it, add a photo or delete it, once the sheet is gone", async () => {
    await renderThemed(<MachineSheet isOpen onClose={jest.fn()} exercise={PULLS} itemId="i1" view={baseView()} />);
    await fireEvent.press(screen.getByTestId("machine-edit-g:home"));
    await act(() => new Promise((done) => setTimeout(done, 450)));
    expect(screen.getByTestId("machine-modal")).toBeOnTheScreen();
    expect(screen.getByText("Nazwij")).toBeOnTheScreen();
  });

  const sure = () => baseView({ setup: "m:gate", gymMachineId: "gate", canUsual: true, hint: { kind: "sure", weight: 72.5 }, referenceWeight: 40, reference: "g:home", referencePlace: "na „Brama wąska · Dom”" });
  const noHistory = { previousSets: [], stats: { lastWeight: "40", lastReps: 8, maxWeight: "90", maxWeightReps: 5 } as never };

  it("a new machine opens no window: one line says what was lifted elsewhere and 'Zacznij od' has the weight that should match (ADR 166)", async () => {
    await renderThemed(<WorkoutItemCard {...card({ ...noHistory, machine: sure() })} />);
    expect(screen.getByText("Ostatnio na „Brama wąska · Dom”: 40 kg, tu to ok. 72,5 kg")).toBeOnTheScreen();
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Zacznij od72,5 kg × 8");
  });

  const unknown = () => baseView({ canUsual: true, hint: { kind: "unknown" }, reference: "g:gym", referenceWeight: 50, referencePlace: "w „Dom”", referenceLevel: 66.7 });

  it("weights not known here: the line only, the editor has the reps and an empty weight", async () => {
    await renderThemed(<WorkoutItemCard {...card({ ...noHistory, machine: unknown() })} />);
    expect(screen.getByText("Ostatnio w „Dom”: 50 kg")).toBeOnTheScreen();
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    await fireEvent.press(screen.getByText("Wpisz wynik"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("");
    expect(screen.getByTestId("draft-reps").props.value).toBe("8");
  });

  it("asks whether it is as heavy only after a set close to the usual one, once (ADR 166)", async () => {
    const { ctx, db } = mockWorld;
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wyciąg");
    const real = addItem(ctx, createWorkout(ctx, {}).id, "00000000-0000-4000-8000-0000000000e1");
    const title = "Jest tu tak samo ciężko jak w „Dom”?";
    const at = (kg: number) => <WorkoutItemCard {...card({ ...noHistory, item: cableItem(real.id, { sets: [{ ...set(kg), repetitions: 10 }] }), machine: unknown() })} />;
    const far = await renderThemed(at(30));
    expect(screen.queryByText(title)).toBeNull();
    await far.unmount();
    const { unmount } = await renderThemed(at(50));
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByTestId("set-choice-last")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("item-same-same-1"));
    expect(requireItem(db, real.id)).toMatchObject({ usualRatio: true });
    expect(screen.queryByText(title)).toBeNull();
    await unmount();
    await renderThemed(at(50));
    expect(screen.queryByText(title)).toBeNull();
  });

  it("a first set far off the range brings a corrected weight, with the suggestions switched on (#659)", async () => {
    const light = cableItem("i1", { sets: [set(40, 20)] });
    const { unmount } = await renderThemed(<WorkoutItemCard {...card({ ...noHistory, item: light, machine: sure() })} />);
    expect(screen.queryByText("Poszło lekko, możesz dołożyć")).toBeNull();
    await unmount();
    flags.set("progression", JSON.stringify({ enabled: true, ranges: { [light.exerciseId]: { repMin: 8, repMax: 12 } } }));
    await renderThemed(<WorkoutItemCard {...card({ ...noHistory, item: light, machine: sure() })} />);
    expect(screen.getByText("Poszło lekko, możesz dołożyć")).toBeOnTheScreen();
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/47,5 kg × 10/);
  });

  it("at another branch of the chain the card asks 'Ta sama maszyna?' instead of the dialog (#658, ADR 155)", async () => {
    const { ctx, db } = mockWorld;
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wyciąg");
    const real = addItem(ctx, createWorkout(ctx, {}).id, "00000000-0000-4000-8000-0000000000e1");
    const branch = baseView({ setup: "g:b", canUsual: true, newSetup: true, hint: { kind: "unknown" }, referenceWeight: 40, chain: { from: "Just Gym, Piotrkowska 3", weight: 40, same: { gymMachineId: null, usualRatio: true } } });
    const asked = card({ ...noHistory, item: cableItem(real.id), machine: branch });
    const { unmount } = await renderThemed(<WorkoutItemCard {...asked} />);
    expect(screen.getByText("Just Gym, Piotrkowska 3: ostatnio 40 kg")).toBeOnTheScreen();
    expect(screen.queryByTestId("set-choice-own")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-chain-other-1"));
    expect(requireItem(db, real.id)).toMatchObject({ usualRatio: false });
    expect(screen.queryByText("Ta sama maszyna?")).toBeNull();
    expect(screen.getByText("Wpisz wynik")).toBeOnTheScreen();
    await unmount();
    flags.clear();
    await renderThemed(<WorkoutItemCard {...asked} />);
    await fireEvent.press(screen.getByTestId("item-chain-same-1"));
    expect(requireItem(db, real.id)).toMatchObject({ usualRatio: true });
    expect(screen.queryByText("Ta sama maszyna?")).toBeNull();
  });

  it("a wrong 'Tak' corrects itself: far weights are counted apart, with 'Cofnij' (ADR 166)", async () => {
    const { ctx, db } = mockWorld;
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wyciąg");
    const real = addItem(ctx, createWorkout(ctx, {}).id, "00000000-0000-4000-8000-0000000000e1");
    setItemMachine(ctx, real.id, { gymMachineId: null, usualRatio: true });
    const toasts: Toast[] = [];
    const stop = subscribeToast((toast) => void (toast && toasts.push(toast)));
    const p = card({ machine: baseView({ usualRatio: true, canUsual: true, lastBest: 50 }) });
    function Harness() {
      const [sets, setSets] = useState<ReturnType<typeof set>[]>([]);
      return (
        <>
          <Text testID="save-set" onPress={() => setSets([set(60)])} />
          <WorkoutItemCard {...p} item={cableItem(real.id, { sets })} />
        </>
      );
    }
    await renderThemed(<Harness />);
    await fireEvent.press(screen.getByTestId("save-set"));
    expect(requireItem(db, real.id)).toMatchObject({ usualRatio: false });
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    expect(toasts[0]).toMatchObject({ message: "Ciężar jest tu inny, więc liczę tę maszynę osobno", action: { label: "Cofnij" } });
    await act(() => toasts[0]!.action!.onPress());
    expect(requireItem(db, real.id)).toMatchObject({ usualRatio: true });
    stop();
  });

  // 2.2 times more than last time: probably pounds.
  const POUNDS = "Funty czy inna maszyna?";
  const JUMPED = "Inny ciężar niż ostatnio. Inna maszyna?";

  it("a far heavier saved set puts one quiet line on the card, never a window (ADR 169)", async () => {
    const p = card({ machine: baseView({ lastBest: 50 }) });
    // Saved sets arrive as new props, as after a database write.
    function Harness() {
      const [sets, setSets] = useState<ReturnType<typeof set>[]>([]);
      return (
        <>
          <Text testID="save-set" onPress={() => setSets((s) => [...s, { ...set(80), id: `s${s.length}` }])} />
          <WorkoutItemCard {...p} item={cableItem("i1", { sets })} />
        </>
      );
    }
    await renderThemed(<Harness />);
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    await fireEvent.press(screen.getByTestId("save-set"));
    expect(screen.queryByText("To inna maszyna?")).toBeNull();
    await fireEvent.press(screen.getByText(POUNDS));
    expect(screen.getByText("To inna maszyna?")).toBeOnTheScreen();
    expect(screen.getByText("Ciężar mocno inny niż ostatnio")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Nie, ta sama"));
    expect(screen.queryByText(POUNDS)).toBeNull();
    await fireEvent.press(screen.getByTestId("save-set"));
    expect(screen.queryByText(POUNDS)).toBeNull();
  });

  /** Shows the item with each list of sets in turn; "next-sets" moves on, as database writes would. */
  async function renderSteps(lastBest: number, steps: ReturnType<typeof set>[][]) {
    const p = card({ machine: baseView({ lastBest }) });
    function Harness() {
      const [i, setI] = useState(0);
      return (
        <>
          <Text testID="next-sets" onPress={() => setI((n) => n + 1)} />
          <WorkoutItemCard {...p} item={cableItem("i1", { sets: steps[i]! })} />
        </>
      );
    }
    await renderThemed(<Harness />);
  }

  it("undoing a set delete brings the set back without asking", async () => {
    const heavy = [set(40), { ...set(80), id: "s2" }];
    await renderSteps(50, [heavy, [heavy[0]!], heavy]);
    await fireEvent.press(screen.getByTestId("next-sets"));
    await fireEvent.press(screen.getByTestId("next-sets"));
    expect(screen.queryByText(JUMPED)).toBeNull();
  });

  it("far lighter asks only after the second light set", async () => {
    const light = set(30);
    await renderSteps(100, [[], [light], [light, { ...light, id: "s2" }]]);
    await fireEvent.press(screen.getByTestId("next-sets"));
    expect(screen.queryByText(JUMPED)).toBeNull();
    await fireEvent.press(screen.getByTestId("next-sets"));
    expect(screen.getByText(JUMPED)).toBeOnTheScreen();
  });

  const allMachineStats = { lastWeight: "80", lastReps: 8, maxWeight: "90", maxWeightReps: 5 } as never;

  it("on a machine without own previous sets and without a hint the all-machine stats offer nothing: only 'Wpisz wynik', no 'Ostatnio' in the menu", async () => {
    await renderThemed(<WorkoutItemCard {...card({ previousSets: [], stats: allMachineStats, machine: baseView({ setup: "m:gate" }) })} />);
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    await fireEvent.press(screen.getByText("Wpisz wynik"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("");
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-info-1")).toHaveTextContent("Rekord: 90 kg × 5");
    expect(screen.queryByText(/Ostatnio/)).toBeNull();
  });

  it("a sure hint gives the weight, with the usual reps", () => {
    const view = baseView({ setup: "m:gate", hint: { kind: "sure", weight: 40 }, referenceWeight: 80, reference: "g:home", referencePlace: "na „Brama · Dom”" });
    expect(statsForDefaults(allMachineStats, [{}], view)).toBe(allMachineStats);
    expect(statsForDefaults(allMachineStats, [], view)).toMatchObject({ lastWeight: "40", lastReps: 8 });
  });

  it("Live Activity proposes a set from the item's own machine only", () => {
    const { ctx, db } = mockWorld;
    const e = "00000000-0000-4000-8000-0000000000e1";
    seedExercise(db, e, "Wyciąg");
    db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, e)).run();
    const gym = createGym(ctx, { name: "Dom" });
    const m = createMachine(ctx, { gymId: gym.id, name: "Brama" });
    const before = createWorkout(ctx, { gymId: gym.id, workoutDate: day(3) });
    addSet(ctx, addItem(ctx, before.id, e).id, { weight: "80", repetitions: 8 });
    completeWorkout(ctx, before.id, 600);
    const now = createWorkout(ctx, { gymId: gym.id });
    addItem(ctx, now.id, e, { gymMachineId: m.id, usualRatio: false });
    const w = getActiveWorkout(db)!;
    const { previous, machines } = readPrevious(db, w);
    expect(previous?.previousSetsByExerciseId.get(e)).toBeUndefined();
    expect(getStatsMap(db).get(e)).toMatchObject({ lastWeight: "80" });
    // Nothing done on this machine yet: no button rather than "0 kg × 1".
    expect(buildGuide(w, null, previous, getStatsMap(db), machines).proposal).toBeNull();
  });

  it("the machine key (screen and Live Activity re-read) changes on a rename and a new default gym", () => {
    const { ctx, db } = mockWorld;
    const gym = createGym(ctx, { name: "Dom" });
    const m = createMachine(ctx, { gymId: gym.id, name: "Brama" });
    const keys = [machineKeyOf(db, null)];
    updateMachine(ctx, m.id, { name: "Brama wąska" });
    keys.push(machineKeyOf(db, null));
    setDefaultGym(ctx, gym.id);
    keys.push(machineKeyOf(db, null));
    expect(new Set(keys).size).toBe(3);
  });
});
