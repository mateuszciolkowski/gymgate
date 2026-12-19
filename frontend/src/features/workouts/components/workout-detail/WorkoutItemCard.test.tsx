// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { computePreviousSets } from "@/utils/previousSets";
import type { Workout, WorkoutItem } from "@/types/workout";

function makeItem(overrides: Partial<WorkoutItem> = {}): WorkoutItem {
  return {
    id: "item-1",
    workoutId: "w-current",
    exerciseId: "bench",
    orderInWorkout: 0,
    createdAt: "2026-01-10T00:00:00.000Z",
    updatedAt: "2026-01-10T00:00:00.000Z",
    exercise: { id: "bench", name: "Wyciskanie sztangi", muscleGroups: [] },
    sets: [],
    ...overrides,
  };
}

const noop = () => {};

describe("WorkoutItemCard draft prefill", () => {
  it("prefills the new-set draft from the most recent workout's real sets, even if that workout is still DRAFT", () => {
    // End-to-end regression for the reported bug: the "previous set" hint was
    // computed only from COMPLETED workouts, so an unfinished-but-more-recent
    // session's real numbers were ignored in favor of stale, older data —
    // this exercises the full path: workouts -> computePreviousSets -> the
    // actual rendered draft-set input.
    const olderCompleted: Workout = {
      id: "w-old",
      userId: "u1",
      workoutDate: "2026-01-01T00:00:00.000Z",
      status: "COMPLETED",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      items: [makeItem({ id: "item-old", workoutId: "w-old", sets: [
        { id: "s1", itemId: "item-old", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" },
      ] })],
    };
    const newerDraft: Workout = {
      id: "w-new-draft",
      userId: "u1",
      workoutDate: "2026-01-08T00:00:00.000Z",
      status: "DRAFT",
      createdAt: "2026-01-08T00:00:00.000Z",
      updatedAt: "2026-01-08T00:00:00.000Z",
      items: [makeItem({ id: "item-new", workoutId: "w-new-draft", sets: [
        { id: "s2", itemId: "item-new", setNumber: 1, weight: "80", repetitions: 5, createdAt: "", updatedAt: "" },
      ] })],
    };

    // "current-open-workout" is the workout the user has open right now (e.g.
    // just added the exercise, no sets logged yet) — excluded from the hint.
    const { previousSetsByExerciseId } = computePreviousSets(
      [olderCompleted, newerDraft],
      "current-open-workout",
    );

    const currentItem = makeItem({ sets: [] });

    render(
      <WorkoutItemCard
        item={currentItem}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded={true}
        stats={{
          id: "stat-1",
          userId: "u1",
          exerciseId: "bench",
          maxWeight: "999",
          maxWeightReps: 1,
          maxWeightDate: "2026-01-01T00:00:00.000Z",
          lastWeight: "999",
          lastReps: 1,
          lastWorkoutDate: "2026-01-01T00:00:00.000Z",
          totalWorkouts: 2,
        }}
        previousSets={previousSetsByExerciseId.get("bench")}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );

    // Should reflect the newer DRAFT workout's real numbers (80x5), not the
    // older COMPLETED one (60x8) and not the unrelated stats fallback (999x1).
    const ready = screen.getByTestId("ready-set");
    expect(ready.textContent).toContain("80");
    expect(ready.textContent).toContain("5");
    expect(ready.textContent).not.toContain("999");
    fireEvent.click(screen.getByTestId("ready-set-edit"));
    expect(screen.getByDisplayValue("80")).toBeTruthy();
    expect(screen.getByDisplayValue("5")).toBeTruthy();
  });
});

describe("WorkoutItemCard progression suggestion (#125)", () => {
  afterEach(() => localStorage.clear());

  type Sets = Array<{ setNumber: number; weight: string; repetitions: number }>;
  const renderCard = (previousSets: Sets, sessions: Sets[] = previousSets.length > 0 ? [previousSets, previousSets] : []) =>
    render(
      <WorkoutItemCard
        item={makeItem({ sets: [] })}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded={true}
        previousSets={previousSets}
        history={sessions.length > 0 ? { sessions, weeklySets: 12, daysSinceLast: 7, daysSinceLastWorkout: 7 } : undefined}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );

  // The bench's own range 8–12 (#137), so the cases below keep their numbers.
  const enable = () => localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
  const twelves = [{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }];

  it("is off by default: the ready row holds the last values, with no explanation (#138)", () => {
    renderCard(twelves);
    expect(screen.getByTestId("ready-set").textContent).toContain("60");
    expect(screen.getByTestId("ready-set").textContent).toContain("12");
    expect(screen.queryByTestId("ready-set-why")).toBeNull();
    expect(screen.queryByText("Sugerowane")).toBeNull();
    expect(screen.queryByText("Jak ostatnio")).toBeNull();
  });

  it("switched on, stays silent when the level should be kept (ADR 020)", () => {
    enable();
    renderCard(twelves, [twelves]);
    expect(screen.getByTestId("ready-set").textContent).toContain("12");
    expect(screen.queryByTestId("ready-set-why")).toBeNull();
    expect(screen.queryByText(/^Dołóż/)).toBeNull();
  });

  it("switched on, the ready row holds the suggestion and says why", () => {
    enable();
    renderCard([{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }]);
    expect(screen.getByTestId("ready-set").textContent).toContain("62,5");
    expect(screen.getByTestId("ready-set-why").textContent).toBe("↗ +2,5 kg, bo ostatnio każda seria doszła do góry zakresu");
    fireEvent.click(screen.getByTestId("ready-set-edit"));
    expect(screen.getByDisplayValue("62,5")).toBeTruthy();
    expect(screen.getByDisplayValue("8")).toBeTruthy();
  });

  it("follows the exercise's default range: an exercise without muscles is single-joint, 8–12 (#137)", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, repMin: 8, repMax: 12, countedSets: "heaviest" }));
    renderCard([{ setNumber: 1, weight: "60", repetitions: 10 }]);
    expect(screen.getByTestId("ready-set").textContent).toContain("11");
    expect(screen.getByTestId("ready-set-why").textContent).toBe("↗ +1 powt., bo ostatnie dwa treningi dały podobny wynik");
  });

  it("shows no ready row without a previous session", () => {
    renderCard([]);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    expect(screen.getByText("+ Dodaj serię")).toBeTruthy();
  });
});

describe("WorkoutItemCard one-tap set (#167)", () => {
  afterEach(() => localStorage.clear());
  const twelves = [{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }];
  const set = (weight: string, repetitions: number) => ({ id: "s1", itemId: "item-1", setNumber: 1, weight, repetitions, createdAt: "", updatedAt: "" });
  const renderCard = (sets: WorkoutItem["sets"], previousSets = twelves) => {
    const onAddSet = vi.fn();
    const card = (expanded: boolean) => (
      <WorkoutItemCard
        item={makeItem({ sets })} exerciseNumber={1} isCompleted={false} isExpanded={expanded} previousSets={previousSets}
        history={{ sessions: [twelves, twelves], weeklySets: 12, daysSinceLast: 7, daysSinceLastWorkout: 7 }}
        onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop} onAddSet={onAddSet} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()}
      />
    );
    // Collapsing drops the editor that a just-added exercise opens by itself.
    const { rerender } = render(card(true));
    rerender(card(false));
    rerender(card(true));
    return onAddSet;
  };

  it("the tick saves exactly the ready values, 'Inna seria' opens the editor with them", () => {
    const onAddSet = renderCard([set("62.5", 7)]);
    expect(screen.getByTestId("ready-set").textContent).toContain("#2");
    expect(screen.getByText("+ Inna seria")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 62.5, repetitions: 7, setNumber: 2 });
    fireEvent.click(screen.getByText("+ Inna seria"));
    expect(screen.getByDisplayValue("62,5")).toBeTruthy();
    expect(screen.queryByTestId("ready-set")).toBeNull();
  });

  it("the first ready set comes from the previous session; with no values only '+ Dodaj serię', which opens the editor", () => {
    const onAddSet = renderCard([]);
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 1 });
    cleanup();
    const unknown = renderCard([], []);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(unknown).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("0")).toBeTruthy();
  });

  it("the numbers open the editor with the ready values", () => {
    renderCard([]);
    fireEvent.click(screen.getByTestId("ready-set-edit"));
    expect(screen.getByDisplayValue("60")).toBeTruthy();
    expect(screen.getByDisplayValue("12")).toBeTruthy();
  });

  it("once the planned sets are logged the ready row is gone and '+ Dodaj serię' repeats the last set", () => {
    const logged = [1, 2, 3].map((n) => ({ ...set("60", 12), id: `s${n}`, setNumber: n }));
    const onAddSet = renderCard(logged);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 4 });
  });

  it("the suggestion stays on the card for the next set after one is logged", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    renderCard([set("62.5", 8)]);
    expect(screen.getByTestId("ready-set").textContent).toContain("#2");
    expect(screen.getByTestId("ready-set").textContent).toContain("62,5");
  });

  it("keeps Ostatnio and Rekord off the card; the menu shows them", () => {
    render(
      <WorkoutItemCard
        item={makeItem()} exerciseNumber={1} isCompleted={false} isExpanded previousSets={twelves}
        lastSetsSummary="60 kg × 12, 60 kg × 12"
        stats={{ id: "x", userId: "u", exerciseId: "bench", maxWeight: "100", maxWeightReps: 3, maxWeightDate: "", lastWeight: "60", lastReps: 12, lastWorkoutDate: "", totalWorkouts: 2 }}
        onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop} onAddSet={noop} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()}
      />,
    );
    expect(screen.queryByText("Rekord:")).toBeNull();
    expect(screen.queryByText("Brak zapisanych serii.")).toBeNull();
    fireEvent.click(screen.getByTestId("workout-item-more-item-1"));
    const info = screen.getByTestId("workout-item-info-item-1");
    expect(info.textContent).toBe("Ostatnio: 60 kg × 12, 60 kg × 12Rekord: 100 kg × 3");
  });
});

describe("WorkoutItemCard set weight display (#193)", () => {
  it("shows a saved set's weight with the decimal comma", () => {
    render(
      <WorkoutItemCard
        item={makeItem({ sets: [{ id: "s1", itemId: "item-new", setNumber: 1, weight: "62.5", repetitions: 8, createdAt: "", updatedAt: "" }] })}
        exerciseNumber={1}
        isCompleted={true}
        isExpanded={true}
        previousSets={[]}
        onToggleExpand={() => {}}
        onUpdateSet={() => {}}
        onDeleteSet={() => {}}
        onAddSet={() => {}}
        onDeleteExercise={() => {}}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );
    expect(screen.getByText("62,5")).toBeTruthy();
  });
});

describe("WorkoutItemCard photo button", () => {
  afterEach(cleanup);

  it("shows the photo thumbnail that opens the photo without toggling the card (#297)", () => {
    const onToggleExpand = vi.fn();
    const photos = [{ id: "p1", photoStage: "START", photoUrl: "/photos/p1.jpg" }];
    render(
      <WorkoutItemCard
        item={makeItem({ exercise: { id: "bench", name: "Wyciskanie sztangi", muscleGroups: ["CHEST"], photos } as WorkoutItem["exercise"] })}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded={false}
        onToggleExpand={onToggleExpand}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pokaż zdjęcie" }));
    expect(onToggleExpand).not.toHaveBeenCalled();
    expect(screen.getByAltText("Pozycja startowa")).toBeTruthy();
  });

  it("header: the name on its own row, main body parts as tags (#304)", () => {
    const exercise = { id: "bss", name: "Przysiad bułgarski na maszynie Smitha", muscleGroups: ["QUADS", "GLUTES"], muscles: ["QUADS", "GLUTES", "ADDUCTORS"], primaryMuscles: ["QUADS", "GLUTES"] };
    render(
      <WorkoutItemCard
        item={makeItem({ exercise: exercise as WorkoutItem["exercise"] })}
        exerciseNumber={2}
        isCompleted={false}
        isExpanded={false}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );
    const name = screen.getByRole("heading", { name: exercise.name });
    expect(name.className).not.toContain("truncate");
    expect(name.parentElement?.textContent).toBe(`#2${exercise.name}`);
    expect(name.parentElement?.nextElementSibling?.textContent).toContain("NogiPośladki· 0/3 serie");
  });

  const set = (n: number) => ({ id: `s${n}`, itemId: "item-1", setNumber: n, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" });
  const renderHeader = (sets: number, isCompleted = false) =>
    render(
      <WorkoutItemCard
        item={makeItem({ sets: Array.from({ length: sets }, (_, i) => set(i + 1)) })}
        exerciseNumber={1}
        isCompleted={isCompleted}
        isExpanded={false}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );

  it("header: sets done out of the planned ones, accent and a check once reached (#304)", () => {
    renderHeader(1);
    const progress = screen.getByTestId("workout-item-sets-item-1");
    expect(progress.textContent).toBe("· 1/3 serie");
    expect(progress.style.color).toBe("var(--gg-text-muted)");
    cleanup();
    localStorage.setItem("progression", JSON.stringify({ defaultSets: 2 }));
    renderHeader(2, true);
    expect(screen.getByTestId("workout-item-sets-item-1").textContent).toBe("· ✓ 2/2 serie");
    expect(screen.getByTestId("workout-item-sets-item-1").style.color).toBe("var(--gg-a2)");
    localStorage.clear();
  });
});

describe("WorkoutItemCard extra-set advice follows the planned sets (#304)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const four = [1, 2, 3, 4].map((setNumber) => ({ setNumber, weight: "60", repetitions: 10 }));
  const three = [1, 2, 3].map((n) => ({ id: `s${n}`, itemId: "item-1", setNumber: n, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }));
  const renderAdvice = (sets: WorkoutItem["sets"] = []) =>
    render(
      <WorkoutItemCard
        item={makeItem({ sets })}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded={true}
        previousSets={four}
        history={{ sessions: [four, four, four], weeklySets: 4, daysSinceLast: 7, daysSinceLastWorkout: 7 }}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );

  it("default 3 sets: the first set gets a rep, and no 4th set is offered", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    renderAdvice();
    expect(screen.getByTestId("ready-set-why").textContent).toContain("+1 powt.");
    cleanup();
    renderAdvice(three);
    expect(screen.queryByTestId("ready-set")).toBeNull();
  });

  it("own 4 sets: after 4 logged sets a 5th is offered, with its reason", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } }, sets: { bench: 4 } }));
    renderAdvice(three);
    expect(screen.getByTestId("ready-set").textContent).toContain("#4");
    cleanup();
    renderAdvice([...three, { id: "s4", itemId: "item-1", setNumber: 4, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }]);
    expect(screen.getByTestId("ready-set").textContent).toContain("#5");
    expect(screen.getByTestId("ready-set-why").textContent).toBe("↗ Dodatkowa seria, bo wynik stoi od trzech treningów");
  });
});

describe("WorkoutItemCard bodyweight exercise (ADR 039)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const eights = [1, 2].map((setNumber) => ({ setNumber, weight: "0", repetitions: 8 }));
  const pullUp = { id: "bench", name: "Podciąganie", muscleGroups: [], equipment: "BODYWEIGHT" };
  const renderBodyweight = (bodyKgToday: number | null, sets: WorkoutItem["sets"] = []) =>
    render(
      <WorkoutItemCard
        item={makeItem({ exercise: pullUp, sets })}
        exerciseNumber={1}
        isCompleted={false}
        isExpanded={true}
        previousSets={eights}
        history={{ sessions: [eights, eights], weeklySets: 4, daysSinceLast: 7, daysSinceLastWorkout: 7 }}
        bodyKgToday={bodyKgToday}
        onToggleExpand={noop}
        onUpdateSet={noop}
        onDeleteSet={noop}
        onAddSet={noop}
        onDeleteExercise={noop}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );
  const enable = (extra: object = {}) =>
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 6, repMax: 8 } }, ...extra }));

  it("with a logged 80 kg body weight, 2 × 8 at 0 kg on a 6–8 range gets a first added load", () => {
    enable();
    renderBodyweight(80);
    expect(screen.getByTestId("ready-set").textContent).toContain("2,5");
    expect(screen.getByTestId("ready-set-why").textContent).toContain("+2,5 kg");
  });

  it("without a body weight, or with the switch off, no load is advised from 0 kg", () => {
    enable();
    renderBodyweight(null);
    expect(screen.getByTestId("ready-set-why").textContent).not.toContain("kg");
    cleanup();
    enable({ useBodyWeight: false });
    renderBodyweight(80);
    expect(screen.getByTestId("ready-set-why").textContent).not.toContain("kg");
  });

  it("the set editor's weight field reads '+ obciążenie (kg)'", () => {
    renderBodyweight(80, [{ id: "s1", itemId: "item-1", setNumber: 1, weight: "0", repetitions: 8, createdAt: "", updatedAt: "" }]);
    fireEvent.click(screen.getByTitle("Edytuj serię"));
    expect(screen.getByLabelText("+ obciążenie (kg)")).toBeTruthy();
    expect(screen.queryByLabelText("Ciężar (kg)")).toBeNull();
  });
});

describe("WorkoutItemCard scrolls to a set added by a tap (#345)", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  const mk = (id: string, n: number) => ({ id, itemId: "item-1", setNumber: n, weight: "60", repetitions: 12, createdAt: "", updatedAt: "" });
  const card = (sets: WorkoutItem["sets"]) => (
    <WorkoutItemCard
      item={makeItem({ sets })} exerciseNumber={1} isCompleted={false} isExpanded
      onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop} onAddSet={vi.fn()} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()}
    />
  );
  const spy = () => {
    const fn = vi.fn();
    Element.prototype.scrollIntoView = fn;
    return fn;
  };

  it("brings the new row into view (nearest, smooth) after the tick", () => {
    const scroll = spy();
    const { rerender, container } = render(card([mk("s1", 1)]));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(scroll).not.toHaveBeenCalled();
    rerender(card([mk("s1", 1), mk("s2", 2)]));
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
    expect(scroll.mock.contexts[0]).toBe(container.querySelector('[data-set-key="s2"]'));
  });

  it("does not scroll for a set that arrives without a tap (sync)", () => {
    const scroll = spy();
    const { rerender } = render(card([mk("s1", 1)]));
    rerender(card([mk("s1", 1), mk("s2", 2)]));
    expect(scroll).not.toHaveBeenCalled();
  });
});
