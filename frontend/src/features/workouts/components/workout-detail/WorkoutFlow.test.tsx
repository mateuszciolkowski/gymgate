// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { WorkoutDetailScreen } from "./WorkoutDetailScreen";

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
    skipPlanExercise: vi.fn(),
    addSet: vi.fn(),
    deleteExercise: vi.fn(),
    setItemsSuperset: vi.fn(),
    updatePlan: vi.fn(),
    createPlan: vi.fn(),
    reopenWorkout: vi.fn(),
  };
});

const planItem = (exerciseId: string, order: number, supersetGroup: string | null) => ({ id: `pi-${exerciseId}`, planId: "p1", exerciseId, orderInPlan: order, supersetGroup, alternativeExerciseIds: [], exercise: { id: exerciseId, name: fake.names[exerciseId], muscleGroups: [] } });
const pushPlan = { id: "p1", name: "Push", creatorUserId: "1", isPublic: false, isFavorite: false, createdAt: "", updatedAt: "", items: [{ ...planItem("bench", 1, "gp"), alternativeExerciseIds: ["press"] }, planItem("fly", 2, "gp"), planItem("squat", 3, null)] };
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
    skipPlanExercise: fake.skipPlanExercise,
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
      addSet: fake.addSet,
      updateSet: vi.fn(),
      deleteSet: vi.fn(),
      deleteExercise: fake.deleteExercise,
      updateExerciseNotes: vi.fn(),
      setItemsSuperset: fake.setItemsSuperset,
      updateWorkout: vi.fn(),
      completeWorkout: vi.fn(),
      reopenWorkout: fake.reopenWorkout,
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
  fake.addSet.mockImplementation(async (itemId: string, data: { weight: number; repetitions: number; setNumber: number }) => {
    fake.state.items = fake.state.items.map((i) => (i.id === itemId ? { ...i, sets: [...(i.sets as unknown[]), { ...data, id: `s${data.setNumber}-${itemId}`, itemId, weight: String(data.weight), createdAt: "" }] } : i));
    fake.emit();
  });
  fake.deleteExercise.mockImplementation(async (itemId: string) => {
    fake.state.items = fake.state.items.filter((i) => i.id !== itemId);
    fake.emit();
  });
  localStorage.setItem("gymgate-rest-offered", "1");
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
  localStorage.clear();
  vi.clearAllMocks();
});

const set = (n: number) => ({ id: `s${n}`, setNumber: n, weight: "50", repetitions: 5, createdAt: "" });
/** Exercises with the number of sets already logged (three are planned). */
const seed = (logged: Record<string, number>, planId: string | null = null) => {
  fake.state.items = Object.entries(logged).map(([id, n]) => ({ ...fake.makeItem(id), sets: Array.from({ length: n }, (_, i) => set(i + 1)) }));
  fake.state.planId = planId;
};
const renderScreen = () => render(<WorkoutDetailScreen workoutId="w1" onBack={noop} />);
/** Names of the open exercises. */
const open = () =>
  Array.from(document.querySelectorAll<HTMLElement>("[data-item-key]"))
    .filter((el) => el.querySelector("[data-testid^='add-set'],[data-testid='own-set']") || /Wpisz (inny )?wynik|\+ Dodaj serię|Wpisz serię/.test(el.textContent ?? ""))
    .map((el) => el.dataset.itemKey);
/** The tab with this exercise. */
const tab = (name: string) => screen.getAllByTestId("workout-tab").find((t) => t.textContent!.includes(name))!;
const key = (n: number) => String(fake.state.items[n]!.id);
/** The last value again, in one tap. */
const saveSet = async () => {
  await act(async () => fireEvent.click(screen.getByTestId("set-choice-last")));
};

describe("the buttons the guide points at (ADR 100)", () => {
  const target = (id: string) => document.querySelector(`[data-tour="${id}"]`)?.textContent;
  it("an empty workout from a plan, then the first set and the end", () => {
    fake.state.planId = "p1";
    fake.state.items = [];
    renderScreen();
    expect(target("add")).toMatch(/Dodaj wszystkie/);
    cleanup();
    fake.state.planId = null;
    seed({ bench: 0 });
    renderScreen();
    expect(target("set")).toMatch(/Wpisz wynik/);
    expect(target("add")).toBe("Dodaj ćwiczenie");
    expect(target("finish")).toBe("Zakończ trening");
  });
});

describe("finishing a workout from a plan (ADR 089)", () => {
  const finish = async () => { await act(async () => fireEvent.click(screen.getByRole("button", { name: "Zakończ trening" }))); };

  it("asks when something of the plan is left; the question does not finish", async () => {
    seed({ bench: 3, fly: 1 }, "p1");
    renderScreen();
    await finish();
    expect(screen.getByText("Do końca planu: 1 ćwiczenie i 2 serie.")).toBeTruthy();
    expect(screen.queryByTestId("workout-summary")).toBeNull();
    const buttons = screen.getAllByRole("button", { name: "Zakończ trening" });
    await act(async () => fireEvent.click(buttons[buttons.length - 1]!));
    expect(screen.getByTestId("workout-summary")).toBeTruthy();
  });

  it("does not ask when all is done, nor without a plan", async () => {
    seed({ bench: 3, fly: 3, squat: 3 }, "p1");
    renderScreen();
    await finish();
    expect(screen.getByTestId("workout-summary")).toBeTruthy();
    cleanup();
    seed({ bench: 1 });
    renderScreen();
    await finish();
    expect(screen.getByTestId("workout-summary")).toBeTruthy();
  });

  it("'Wróć do treningu' in the summary reopens the workout", async () => {
    seed({ bench: 1 });
    renderScreen();
    await finish();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wróć do treningu" })));
    expect(fake.reopenWorkout).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("workout-summary")).toBeNull();
  });
});

describe("a workout in progress leads from one exercise to the next (ADR 076)", () => {
  it("opens the first unfinished exercise and shows how many are done", () => {
    seed({ bench: 3, squat: 1, curl: 0 });
    renderScreen();
    expect(open()).toEqual([key(1)]);
    expect(screen.getByTestId("workout-progress").textContent).toBe("Zrobione: 1 z 3");
    // The day stands at the end of the name, so the name may take two lines and nothing stands beside it.
    expect(screen.getByTestId("workout-title").className).not.toContain("truncate");
    expect(screen.getByTestId("workout-timer").parentElement).toBe(screen.getByTestId("workout-progress").parentElement);
    expect(screen.getAllByTestId("workout-progress-part")).toHaveLength(3);
  });

  it("the last planned set opens the next exercise, a skipped one at the end; the last of all stays open", async () => {
    seed({ bench: 2, squat: 2, curl: 3 });
    renderScreen();
    fireEvent.click(tab("Przysiad"));
    expect(open()).toEqual([key(1)]);
    await saveSet();
    expect(open()).toEqual([key(0)]);
    await saveSet();
    expect(open()).toEqual([key(0)]);
    expect(screen.getByTestId("workout-progress").textContent).toBe("Zrobione: 3 z 3");
  });

  it("one exercise is on the screen; the tabs switch it (ADR 109)", () => {
    seed({ bench: 3, squat: 0, curl: 0 });
    renderScreen();
    const shown = () => Array.from(document.querySelectorAll<HTMLElement>("[data-item-key]")).filter((el) => !el.closest("[hidden]")).map((el) => el.dataset.itemKey);
    expect(shown()).toEqual([key(1)]);
    expect(tab("Przysiad").getAttribute("aria-current")).toBe("true");
    expect(tab("Wyciskanie").querySelector('[aria-label="Zrobione"]')).toBeTruthy();
    fireEvent.click(tab("Uginanie"));
    expect(shown()).toEqual([key(2)]);
    expect(screen.queryByRole("button", { name: /^Następne/ })).toBeNull(); // the last one
    fireEvent.click(screen.getByRole("button", { name: /^Poprzednie.*Przysiad/ }));
    expect(shown()).toEqual([key(1)]);
    fireEvent.click(screen.getByRole("button", { name: /^Następne.*Uginanie/ }));
    expect(shown()).toEqual([key(2)]);
    // Nothing to close: the name of the only exercise is not a button.
    expect(screen.queryByRole("button", { expanded: true })).toBeNull();
  });

  it("a superset pair shares a tab and a screen (ADR 109)", () => {
    seed({ bench: 3, squat: 1, curl: 0 });
    fake.state.items = fake.state.items.map((i, n) => (n < 2 ? { ...i, supersetGroup: "g" } : i));
    renderScreen();
    expect(screen.getAllByTestId("workout-tab")).toHaveLength(2);
    fireEvent.click(tab("Uginanie"));
    fireEvent.click(tab("Wyciskanie"));
    expect(open()).toEqual([key(1)]); // the one of the pair with sets left
    fireEvent.click(screen.getByRole("button", { name: "Wyciskanie" }));
    expect(open()).toEqual([key(0)]);
  });

  it("deleting the exercise on the screen shows the next one to do", async () => {
    seed({ bench: 0, squat: 0 });
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Więcej akcji" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Usuń ćwiczenie" })));
    expect(open()).toEqual([key(1)]);
  });

  it("an exercise of the plan without a set is skipped, also as an alternative; with a set it is deleted (#653)", async () => {
    seed({ press: 0, squat: 1, curl: 0 }, "p1");
    renderScreen();
    const menu = async (name: string) => {
      fireEvent.click(tab(name));
      const card = document.querySelector<HTMLElement>(`[data-item-key="${fake.state.items.find((i) => fake.names[i.exerciseId as string] === name)!.id}"]`)!;
      await act(async () => fireEvent.click(card.querySelector("[aria-label='Więcej akcji']")!));
    };
    await menu(fake.names.squat!);
    expect(screen.getByRole("button", { name: "Usuń ćwiczenie" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    await menu(fake.names.curl!);
    expect(screen.getByRole("button", { name: "Usuń ćwiczenie" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    await menu(fake.names.press!);
    fireEvent.click(screen.getByRole("button", { name: "Pomiń ćwiczenie" }));
    expect(screen.getByTestId("undo-toast").textContent).toContain("Pominięto ćwiczenie");
    expect(fake.skipPlanExercise).not.toHaveBeenCalled(); // "Cofnij" still works
    await act(async () => cleanup());
    expect(fake.skipPlanExercise).toHaveBeenCalledWith("w1", "bench");
    expect(fake.deleteExercise).toHaveBeenCalledTimes(1);
  });

  it("the alternative chosen with 'Zamień na alternatywę' opens", async () => {
    seed({ bench: 0, squat: 0 }, "p1");
    renderScreen();
    expect(open()).toEqual([key(0)]);
    fireEvent.click(screen.getAllByRole("button", { name: "Więcej akcji" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Zamień na alternatywę" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wyciskanie nad głowę" })));
    const added = fake.state.items.find((i) => i.exerciseId === "press")!;
    expect(fake.state.items.some((i) => i.exerciseId === "bench")).toBe(false);
    expect(open()).toEqual([added.id]);
  });

  it("an exercise the user adds opens; one that comes with a sync does not", async () => {
    seed({ bench: 0 }, "p1");
    renderScreen();
    await act(async () => {
      fake.state.items = [...fake.state.items, fake.makeItem("curl")];
      fake.emit();
    });
    expect(open()).toEqual([key(0)]);
    await act(async () => fireEvent.click(screen.getByText("Kolejne z planu")));
    expect(open()).toEqual([key(2)]);
  });

  it("the plan banner stands under the exercise being done, and on top after its last planned set (ADR 090)", async () => {
    seed({ bench: 2 }, "p1");
    renderScreen();
    const under = () => !!(document.querySelector("[data-item-key]")!.compareDocumentPosition(screen.getByTestId("plan-banner")) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(under()).toBe(true);
    expect(screen.getByTestId("plan-banner").className).toContain("gg-look-panel");
    const reveal = vi.fn();
    Element.prototype.scrollIntoView = reveal;
    await saveSet();
    expect(under()).toBe(false);
    expect(screen.getByTestId("plan-banner").className).toContain("gg-look-banner");
    expect(reveal).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });

  it("the plan banner stands under the whole superset frame", () => {
    seed({ bench: 0, fly: 0 }, "p1");
    fake.state.items = fake.state.items.map((i) => ({ ...i, supersetGroup: "g" }));
    renderScreen();
    const cards = document.querySelectorAll("[data-item-key]");
    expect(cards).toHaveLength(2);
    expect(cards[1]!.compareDocumentPosition(screen.getByTestId("plan-banner")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByTestId("plan-banner")).toHaveLength(1);
  });

  it("no plan banner when the whole plan is in the workout; '⋯' has the plan, notes, details and delete", () => {
    seed({ bench: 0, fly: 0, squat: 0 }, "p1");
    renderScreen();
    expect(screen.queryByText("Kolejne z planu")).toBeNull();
    fireEvent.click(screen.getByLabelText("Więcej"));
    for (const name of ["Ćwiczenia z planu", "Notatki", "Edytuj szczegóły treningu"]) expect(screen.getByText(name)).toBeTruthy();
    fireEvent.click(screen.getByText("Usuń trening"));
    expect(screen.getByText("Usunąć trening?")).toBeTruthy();
  });
});

describe("the rest timer is offered once per device (ADR 076)", () => {
  beforeEach(() => localStorage.removeItem("gymgate-rest-offered"));

  it("after the first saved set; the next set takes it away and it never comes back", async () => {
    seed({ bench: 1, squat: 1 });
    renderScreen();
    await saveSet();
    expect(screen.getByTestId("rest-offer").textContent).toContain("90 sekund");
    await saveSet();
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    await saveSet();
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    expect(localStorage.getItem("gymgate-rest-timer")).toBeNull();
  });

  it("'Włącz' turns it on and starts counting", async () => {
    seed({ bench: 1 });
    renderScreen();
    await saveSet();
    fireEvent.click(screen.getByText("Włącz"));
    expect(localStorage.getItem("gymgate-rest-timer")).toBe("1");
    expect(screen.getByRole("timer")).toBeTruthy();
    expect(screen.queryByTestId("rest-offer")).toBeNull();
  });

  it("leaving the workout takes it away; never asked when the timer was switched off in the settings", async () => {
    seed({ bench: 1 });
    const { unmount } = renderScreen();
    await saveSet();
    unmount();
    renderScreen();
    expect(screen.queryByTestId("rest-offer")).toBeNull();
    cleanup();
    localStorage.clear();
    localStorage.setItem("gymgate-rest-timer", "0");
    seed({ bench: 1 });
    renderScreen();
    await saveSet();
    expect(screen.queryByTestId("rest-offer")).toBeNull();
  });
});
