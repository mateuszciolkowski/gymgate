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

  it("is off by default: only 'Jak ostatnio', no 'Sugerowane' (#138)", () => {
    renderCard(twelves);
    expect(screen.getByRole("button", { name: /Jak ostatnio.*60 kg × 12/ })).toBeTruthy();
    expect(screen.queryByText("Sugerowane")).toBeNull();
    expect(screen.queryByText("Dołóż ciężar")).toBeNull();
  });

  it("switched on, stays silent when the level should be kept (ADR 020)", () => {
    enable();
    renderCard(twelves, [twelves]);
    expect(screen.queryByText(/^Dołóż/)).toBeNull();
    expect(screen.queryByText("Sugerowane")).toBeNull();
    expect(screen.queryByText("Jak ostatnio")).toBeNull();
  });

  it("offers 'Jak ostatnio' and 'Sugerowane' once switched on; picking the suggestion fills the draft", () => {
    enable();
    renderCard([{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }]);
    expect(screen.getByRole("button", { name: /Jak ostatnio.*60 kg × 12/ })).toBeTruthy();
    expect(screen.getByText("Dołóż ciężar")).toBeTruthy();
    expect(screen.getByText(/Zrób 2 × 62,5 kg × 8 powt\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Sugerowane.*62,5 kg × 8/ }));
    expect(screen.getByDisplayValue("62,5")).toBeTruthy();
    expect(screen.getByDisplayValue("8")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Jak ostatnio/ }));
    expect(screen.getByDisplayValue("60")).toBeTruthy();
  });

  it("follows the exercise's default range: an exercise without muscles is single-joint, 8–12 (#137)", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, repMin: 8, repMax: 12, countedSets: "heaviest" }));
    renderCard([{ setNumber: 1, weight: "60", repetitions: 10 }]);
    expect(screen.getByRole("button", { name: /Sugerowane.*60 kg × 11/ })).toBeTruthy();
  });

  it("shows no chips without a previous session", () => {
    renderCard([]);
    expect(screen.queryByText("Sugerowane")).toBeNull();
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

  it("repeats the last set at once, without the editor", () => {
    const onAddSet = renderCard([set("62.5", 7)]);
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 62.5, repetitions: 7, setNumber: 2 });
    expect(screen.queryByDisplayValue("62,5")).toBeNull();
  });

  it("saves the first set from the previous session, and opens the editor when no values are known", () => {
    const onAddSet = renderCard([]);
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 1 });
    cleanup();
    const unknown = renderCard([], []);
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(unknown).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("0")).toBeTruthy();
  });

  it("without an open editor a chip saves the set", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    const onAddSet = renderCard([]);
    fireEvent.click(screen.getByRole("button", { name: /Sugerowane.*62,5 kg × 8/ }));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 62.5, repetitions: 8, setNumber: 1 });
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
  const renderAdvice = () =>
    render(
      <WorkoutItemCard
        item={makeItem({ sets: [] })}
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

  it("default 3 sets: 4 logged sets get a rep, not a 5th set", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    renderAdvice();
    expect(screen.getByText("Dołóż 1 powtórzenie")).toBeTruthy();
  });

  it("own 4 sets: a 5th set is suggested", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } }, sets: { bench: 4 } }));
    renderAdvice();
    expect(screen.getByText("Dołóż 1 serię")).toBeTruthy();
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
    expect(screen.getByText("Dołóż ciężar")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sugerowane.*2,5 kg × 6/ })).toBeTruthy();
  });

  it("without a body weight, or with the switch off, no load is advised from 0 kg", () => {
    enable();
    renderBodyweight(null);
    expect(screen.queryByText("Dołóż ciężar")).toBeNull();
    cleanup();
    enable({ useBodyWeight: false });
    renderBodyweight(80);
    expect(screen.queryByText("Dołóż ciężar")).toBeNull();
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

  it("brings the new row into view (nearest, smooth) after '+ Dodaj serię'", () => {
    const scroll = spy();
    const { rerender, container } = render(card([mk("s1", 1)]));
    fireEvent.click(screen.getByText("+ Dodaj serię"));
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
