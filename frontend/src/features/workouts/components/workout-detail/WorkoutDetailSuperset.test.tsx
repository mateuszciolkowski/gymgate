// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { WorkoutDetailScreen } from "./WorkoutDetailScreen";
import type { WorkoutItem } from "@/types/workout";

// A small fake of DataContext: the workout lives in a store, adds and superset changes update it like the real optimistic path.
const fake = vi.hoisted(() => {
  const state = { items: [] as Array<Record<string, unknown>>, planId: null as string | null, listeners: new Set<() => void>(), version: 0, counter: 0 };
  const emit = () => { state.version++; state.listeners.forEach((l) => l()); };
  const names: Record<string, string> = { bench: "Wyciskanie", fly: "Rozpiętki", squat: "Przysiad", curl: "Uginanie", press: "Wyciskanie nad głowę", newex: "Nowe ćwiczenie" };
  const makeItem = (exerciseId: string, supersetGroup: string | null = null) => {
    state.counter++;
    return { id: `n${state.counter}`, workoutId: "w1", exerciseId, orderInWorkout: state.counter, supersetGroup, createdAt: "", updatedAt: "", exercise: { id: exerciseId, name: names[exerciseId] ?? exerciseId, muscleGroups: [] }, sets: [] };
  };
  return {
    state, emit, makeItem, names,
    NotFound: class NotFound extends Error {},
    addExercise: vi.fn(),
    addExercises: vi.fn(),
    setItemsSuperset: vi.fn(),
    updatePlan: vi.fn(),
    createPlan: vi.fn(),
  };
});

const planItem = (exerciseId: string, order: number, supersetGroup: string | null) => ({ id: `pi-${exerciseId}`, planId: "p1", exerciseId, orderInPlan: order, supersetGroup, alternativeExerciseIds: [], exercise: { id: exerciseId, name: fake.names[exerciseId], muscleGroups: [] } });
const pushPlan = { id: "p1", name: "Push", creatorUserId: "1", isPublic: false, isFavorite: false, createdAt: "", updatedAt: "", items: [planItem("bench", 1, "gp"), planItem("fly", 2, "gp"), planItem("squat", 3, null)] };
const otherPlan = { ...pushPlan, id: "p2", name: "Nogi", items: [{ ...planItem("squat", 1, null), planId: "p2" }] };

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, saveExerciseTimed: vi.fn() }) }));
vi.mock("@/contexts/data", () => ({
  WorkoutNotFoundError: fake.NotFound,
  useData: () => ({
    deleteWorkout: vi.fn(),
    stats: [],
    workouts: [],
    plans: [pushPlan, otherPlan],
    exercises: Object.entries(fake.names).map(([id, name]) => ({ id, name, muscleGroups: [] })),
    skipPlanExercise: vi.fn(),
    updatePlan: fake.updatePlan,
    createPlan: fake.createPlan,
  }),
  useWorkoutData: () => {
    const version = useSyncExternalStore((l) => { fake.state.listeners.add(l); return () => void fake.state.listeners.delete(l); }, () => fake.state.version);
    void version;
    return {
      workout: { id: "w1", status: "DRAFT", workoutName: "Trening", workoutDate: new Date().toISOString(), workoutPlanId: fake.state.planId, skippedPlanExerciseIds: [], items: [...fake.state.items], createdAt: "", updatedAt: "" },
      loading: false,
      error: null,
      addExercise: fake.addExercise,
      addExercises: fake.addExercises,
      addSet: vi.fn(),
      updateSet: vi.fn(),
      deleteSet: vi.fn(),
      deleteExercise: vi.fn(),
      updateExerciseNotes: vi.fn(),
      setItemsSuperset: fake.setItemsSuperset,
      updateWorkout: vi.fn(),
      completeWorkout: vi.fn(),
    };
  },
}));
vi.mock("@/features/exercises", () => ({
  ExerciseSelectionModal: ({ onSelectExercise }: { onSelectExercise: (id: string) => void }) => <button onClick={() => onSelectExercise("newex")}>Wybierz nowe</button>,
}));
vi.mock("@/features/bodyWeight/useBodyWeight", () => ({ useBodyWeight: () => ({ log: [], today: "2026-01-01" }) }));
vi.mock("./useWorkoutHistory", () => ({
  useWorkoutHistory: () => ({ latestSetsByExerciseId: new Map(), previousSetsByExerciseId: new Map(), historyByExerciseId: null, machineByItemId: new Map() }),
}));

const noop = () => {};

beforeEach(() => {
  fake.state.items = [];
  fake.state.planId = null;
  fake.state.counter = 0;
  fake.addExercise.mockImplementation(async (data: { exerciseId: string; supersetGroup?: string | null }) => {
    fake.state.items.push(fake.makeItem(data.exerciseId, data.supersetGroup ?? null));
    fake.emit();
  });
  fake.addExercises.mockImplementation(async (entries: Array<{ exerciseId: string; supersetGroup?: string | null }>) => {
    fake.state.items.push(...entries.map((e) => fake.makeItem(e.exerciseId, e.supersetGroup ?? null)));
    fake.emit();
  });
  fake.setItemsSuperset.mockImplementation(async (changes: Array<{ itemId: string; supersetGroup: string | null }>) => {
    fake.state.items = fake.state.items.map((i) => {
      const c = changes.find((x) => x.itemId === i.id);
      return c ? { ...i, supersetGroup: c.supersetGroup } : i;
    });
    fake.emit();
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const seed = (exerciseIds: string[], planId: string | null) => {
  fake.state.items = exerciseIds.map((id) => fake.makeItem(id));
  fake.state.planId = planId;
};
const renderScreen = () => render(<WorkoutDetailScreen workoutId="w1" onBack={noop} />);
const itemOf = (exerciseId: string) => (fake.state.items as unknown as WorkoutItem[]).find((i) => i.exerciseId === exerciseId)!;

describe("adding a paired plan exercise (#341)", () => {
  it("'Po kolei' adds both exercises of the plan pair with the group and frames them as recommended", async () => {
    seed([], "p1");
    renderScreen();
    fireEvent.click(screen.getByText("Po kolei"));
    await waitFor(() => expect(fake.addExercise).toHaveBeenCalledTimes(2));
    expect(fake.addExercise.mock.calls.map(([d]) => d)).toEqual([
      { exerciseId: "bench", supersetGroup: "gp" },
      { exerciseId: "fly", supersetGroup: "gp" },
    ]);
    expect(await screen.findByText("⇄ ZALECANA SUPERSERIA")).toBeTruthy();
    expect(screen.getAllByTestId("workout-tab").some((t) => /^\d-\d Superseria/.test(t.textContent!))).toBe(true);
  });

  it("'Dodaj wszystkie' adds the pair once and then the rest", async () => {
    seed([], "p1");
    renderScreen();
    expect(screen.queryByText("Kolejne z planu")).toBeNull(); // the empty workout has its own buttons (ADR 083)
    const all = screen.getByText("Dodaj wszystkie (3)");
    fireEvent.click(all);
    fireEvent.click(all); // a second quick tap adds nothing
    await waitFor(() => expect(fake.addExercises).toHaveBeenCalledTimes(1));
    expect(fake.addExercises.mock.calls[0][0]).toEqual([
      { exerciseId: "bench", supersetGroup: "gp" },
      { exerciseId: "fly", supersetGroup: "gp" },
      { exerciseId: "squat", supersetGroup: null },
    ]);
  });

  it("does not add the partner twice when it is already in the workout", async () => {
    seed(["fly"], "p1");
    renderScreen();
    fireEvent.click(screen.getByText("Kolejne z planu"));
    await waitFor(() => expect(fake.addExercise).toHaveBeenCalledTimes(1));
    expect(fake.addExercise).toHaveBeenCalledWith({ exerciseId: "bench", supersetGroup: "gp" });
  });
});

describe("'⇄ Połącz w superserię' dialog (#341)", () => {
  const openDialog = (exerciseId: string) => {
    fireEvent.click(screen.getByTestId(`workout-item-more-${itemOf(exerciseId).id}`));
    fireEvent.click(screen.getByText("Więcej"));
    fireEvent.click(screen.getByText("⇄ Połącz w superserię"));
    return screen.getByRole("dialog", { name: "Superseria" });
  };

  it("pairs with another exercise of the workout: both items get one new group, never touching the plan", async () => {
    seed(["curl", "press"], "p1");
    renderScreen();
    const dialog = openDialog("curl");
    expect(within(dialog).getByText("Z czym połączyć Uginanie?")).toBeTruthy();
    expect(within(dialog).getByText("W tym treningu")).toBeTruthy();
    expect(within(dialog).getByText("Z planu Push")).toBeTruthy();
    fireEvent.click(within(dialog).getByText("Wyciskanie nad głowę"));
    await waitFor(() => expect(fake.setItemsSuperset).toHaveBeenCalledTimes(1));
    const changes = fake.setItemsSuperset.mock.calls[0][0] as Array<{ itemId: string; supersetGroup: string }>;
    expect(changes.map((c) => c.itemId)).toEqual([itemOf("curl").id, itemOf("press").id]);
    expect(changes[0].supersetGroup).toBeTruthy();
    expect(changes[0].supersetGroup).toBe(changes[1].supersetGroup);
    expect(await screen.findByText("⇄ SUPERSERIA")).toBeTruthy();
    expect(screen.queryByText(/ZALECANA/)).toBeNull();
    expect(fake.updatePlan).not.toHaveBeenCalled();
    expect(fake.createPlan).not.toHaveBeenCalled();
  });

  it("pairs with a plan exercise not yet added: it is added with the new group and the current item gets it", async () => {
    seed(["curl"], "p2");
    renderScreen();
    const dialog = openDialog("curl");
    expect(within(dialog).queryByText("W tym treningu")).toBeNull(); // no other exercise to pair with
    fireEvent.click(within(dialog).getByText("Przysiad"));
    await waitFor(() => expect(fake.addExercise).toHaveBeenCalledTimes(1));
    const [{ exerciseId, supersetGroup }] = fake.addExercise.mock.calls[0] as [{ exerciseId: string; supersetGroup: string }];
    expect(exerciseId).toBe("squat");
    expect(fake.setItemsSuperset).toHaveBeenCalledWith([{ itemId: itemOf("curl").id, supersetGroup }]);
    expect(await screen.findByText("⇄ SUPERSERIA")).toBeTruthy();
    expect(fake.updatePlan).not.toHaveBeenCalled();
  });

  it("'+ Dodaj nowe ćwiczenie' opens the picker and pairs with the chosen exercise", async () => {
    seed(["curl"], null);
    renderScreen();
    const dialog = openDialog("curl");
    expect(within(dialog).queryByText(/^Z planu/)).toBeNull(); // no plan, no plan section
    fireEvent.click(within(dialog).getByText("+ Dodaj nowe ćwiczenie"));
    fireEvent.click(screen.getByText("Wybierz nowe"));
    await waitFor(() => expect(fake.addExercise).toHaveBeenCalledTimes(1));
    const [{ exerciseId, supersetGroup }] = fake.addExercise.mock.calls[0] as [{ exerciseId: string; supersetGroup: string }];
    expect(exerciseId).toBe("newex");
    expect(fake.setItemsSuperset).toHaveBeenCalledWith([{ itemId: itemOf("curl").id, supersetGroup }]);
    expect(await screen.findByText("⇄ SUPERSERIA")).toBeTruthy();
  });

  it("'Rozłącz superserię' clears the group of both exercises", async () => {
    seed(["curl", "press"], null);
    fake.state.items = fake.state.items.map((i) => ({ ...i, supersetGroup: "gx" }));
    renderScreen();
    // The first exercise of the pair is open already.
    fireEvent.click(screen.getByTestId(`workout-item-more-${itemOf("curl").id}`));
    fireEvent.click(screen.getByText("Więcej"));
    fireEvent.click(screen.getByText("Rozłącz superserię"));
    await waitFor(() => expect(fake.setItemsSuperset).toHaveBeenCalledTimes(1));
    expect(fake.setItemsSuperset.mock.calls[0][0]).toEqual([
      { itemId: itemOf("curl").id, supersetGroup: null },
      { itemId: itemOf("press").id, supersetGroup: null },
    ]);
    await waitFor(() => expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull());
  });
});
