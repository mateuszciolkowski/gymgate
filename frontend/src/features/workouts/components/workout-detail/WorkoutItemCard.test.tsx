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
    const last = screen.getByTestId("set-choice-last");
    expect(last.textContent).toBe("Powtórz 80 kg × 5");
    expect(last.textContent).not.toContain("999");
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect(screen.getByDisplayValue("5")).toBeTruthy();
  });
});

describe("WorkoutItemCard: the plan, the last time and a mistyped set (ADR 185)", () => {
  afterEach(() => localStorage.clear());
  const last = [{ setNumber: 1, weight: "75", repetitions: 8 }, { setNumber: 2, weight: "92.5", repetitions: 7 }];
  const logged = (weight: string, repetitions: number, setNumber = 1) => ({ id: `s${setNumber}`, itemId: "item-1", setNumber, weight, repetitions, createdAt: "", updatedAt: "" });
  const card = (sets: WorkoutItem["sets"], isCompleted = false) =>
    render(
      <WorkoutItemCard item={makeItem({ sets })} exerciseNumber={1} isCompleted={isCompleted} isExpanded previousSets={last}
        history={isCompleted ? undefined : { sessions: [last], weeklySets: 2, daysSinceLast: 7, daysSinceLastWorkout: 7 }}
        onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop} onAddSet={noop} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()} />,
    );

  it("says the same set of the last workout and the rep range, with the suggestions off", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: false, ranges: { bench: { repMin: 6, repMax: 8 } } }));
    card([logged("75", 8)]);
    expect(screen.getByTestId("set-before").textContent).toBe(" · ostatnio 92,5\u00a0kg\u00a0×\u00a07");
    expect(screen.getByText("6-8 powt.")).toBeTruthy();
    cleanup();
    card([logged("75", 8), logged("75", 8, 2)]);
    expect(screen.queryByTestId("set-before")).toBeNull(); // no third set the last time
    cleanup();
    card([logged("75", 8)], true);
    expect(screen.queryByText("6-8 powt.")).toBeNull();
  });

  it("asks about 600 kg and 'Popraw' opens that set's editor", () => {
    card([logged("600", 8)]);
    expect(screen.getByTestId("set-doubt").textContent).toContain("600\u00a0kg? Ostatnio 92,5\u00a0kg.");
    fireEvent.click(screen.getByText("Popraw"));
    expect(screen.getByDisplayValue("600")).toBeTruthy();
    cleanup();
    card([logged("77.5", 8)]);
    expect(screen.queryByTestId("set-doubt")).toBeNull();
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

  // The bench's own range 8-12 (#137), so the cases below keep their numbers.
  const enable = () => localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
  const twelves = [{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }];

  it("is off by default: only 'Powtórz' and 'Wpisz inny wynik', no 'Spróbuj' (#138)", () => {
    renderCard(twelves);
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 60 kg × 12");
    expect(screen.getByTestId("set-choice-own")).toBeTruthy();
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
  });

  it("switched on, stays silent when the level should be kept (ADR 020)", () => {
    enable();
    renderCard(twelves, [twelves]);
    expect(screen.getByTestId("set-choice-last").textContent).toContain("12");
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.queryByText(/^Dołóż/)).toBeNull();
  });

  it("switched on, two equal buttons that save, 'Wpisz inny wynik' below them (ADR 101)", () => {
    enable();
    renderCard([{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }]);
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 60 kg × 12");
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Spróbuj +2,5 kg 62,5 kg × 8");
    expect(screen.getByTestId("set-choice-suggested").className).toBe(screen.getByTestId("set-choice-last").className);
    expect(screen.getByTestId("set-choice-own").textContent).toBe("Wpisz inny wynik");
    expect(screen.getByRole("heading", { name: "Seria 1 z 3" })).toBeTruthy();
    expect(screen.getByText("Dotknij, żeby zapisać")).toBeTruthy();
  });

  it("follows the exercise's default range: an exercise without muscles is single-joint, 8-12 (#137)", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, repMin: 8, repMax: 12, countedSets: "heaviest" }));
    renderCard([{ setNumber: 1, weight: "60", repetitions: 10 }]);
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 60 kg × 10");
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Spróbuj +1 powt. 60 kg × 11");
  });

  it("without a previous session only 'Wpisz wynik' is shown", () => {
    renderCard([]);
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.getByTestId("set-choices").children).toHaveLength(1);
    expect(screen.getByTestId("set-choice-own").textContent).toBe("Wpisz wynik");
    expect(screen.queryByText("Dotknij, żeby zapisać")).toBeNull();
  });

  it("two buttons when the suggestion equals the last values", () => {
    enable();
    renderCard(twelves, [twelves]);
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.getByTestId("set-choices").children).toHaveLength(2);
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

  it("'Powtórz' saves the last set's values in one tap", () => {
    const onAddSet = renderCard([set("62.5", 7)]);
    expect(screen.getByTestId("set-choices").textContent).toContain("62,5 kg × 7");
    fireEvent.click(screen.getByTestId("set-choice-last"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 62.5, repetitions: 7, setNumber: 2 });
  });

  it("the first set's 'Powtórz' comes from the previous session; 'Wpisz inny wynik' opens the editor with the same values, saved as they are (ADR 087)", () => {
    const onAddSet = renderCard([]);
    fireEvent.click(screen.getByTestId("set-choice-last"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 1 });
    onAddSet.mockClear();
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect(onAddSet).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("12")).toBeTruthy();
    expect(screen.getByDisplayValue("60")).toBeTruthy();
    expect(screen.queryByTestId("set-choices")).toBeNull();
    fireEvent.click(screen.getByText("Zapisz serię"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 1 });
  });

  it("with no known values 'Wpisz inny wynik' opens the editor with an empty weight and saves nothing (ADR 091)", () => {
    const onAddSet = renderCard([], []);
    fireEvent.click(screen.getByTestId("set-choice-own"));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onAddSet).not.toHaveBeenCalled();
  });

  it("the line under the heading: the last session, then how many more, nothing after 'Powtórz' (ADR 101)", () => {
    const enable = () => localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    enable();
    renderCard([]);
    expect(screen.getByTestId("progress-tip").textContent?.replace(/\s/g, " ")).toBe("Ostatnio 60 kg × 12, 12");
    cleanup();
    renderCard([set("62.5", 8)]);
    expect(screen.getByTestId("progress-tip").textContent?.replace(/\s/g, " ")).toBe("Jeszcze 2 razy to samo");
    cleanup();
    renderCard([set("60", 12)]);
    expect(screen.queryByTestId("progress-tip")).toBeNull();
    cleanup();
    localStorage.clear();
    renderCard([]);
    expect(screen.queryByTestId("progress-tip")).toBeNull();
  });

  it("after a suggested weight that got too heavy 'Lżej' saves the last weight (ADR 101)", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    const onAddSet = renderCard([set("62.5", 8), { ...set("62.5", 6), id: "s2", setNumber: 2 }]);
    expect(screen.getByTestId("set-choice-last").textContent).toBe("Powtórz 62,5 kg × 6");
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Lżej 60 kg × 12");
    fireEvent.click(screen.getByTestId("set-choice-suggested"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 3 });
  });

  it("'Spróbuj' saves the assistant's values in one tap", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    const onAddSet = renderCard([]);
    fireEvent.click(screen.getByTestId("set-choice-suggested"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 62.5, repetitions: 8, setNumber: 1 });
  });

  it("after a deleted middle set the rows and the next set are numbered without a gap", () => {
    render(
      <WorkoutItemCard
        item={makeItem({ sets: [set("60", 8), { ...set("60", 8), id: "s3", setNumber: 3 }] })}
        isCompleted={false}
        exerciseNumber={1}
        isExpanded
        onToggleExpand={vi.fn()}
        onAddSet={vi.fn()}
        onUpdateSet={vi.fn()}
        onDeleteSet={vi.fn()}
        onDeleteExercise={vi.fn()}
        onUpdateExerciseNotes={vi.fn()}
      />,
    );
    for (const name of ["Seria 1", "Seria 2", "Seria 3 z 3"]) expect(screen.getByText(name)).toBeTruthy();
  });

  it("a saved set can still be edited", () => {
    const onUpdateSet = vi.fn();
    render(
      <WorkoutItemCard
        item={makeItem({ sets: [set("60", 12)] })} exerciseNumber={1} isCompleted={false} isExpanded previousSets={twelves}
        onToggleExpand={noop} onUpdateSet={onUpdateSet} onDeleteSet={noop} onAddSet={noop} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTitle("Edytuj serię"));
    expect(screen.getByDisplayValue("60")).toBeTruthy();
    expect(screen.getByDisplayValue("12")).toBeTruthy();
  });

  it("once the planned sets are logged the choices are gone and '+ Dodaj serię' repeats the last set", () => {
    const logged = [1, 2, 3].map((n) => ({ ...set("60", 12), id: `s${n}`, setNumber: n }));
    const onAddSet = renderCard(logged);
    expect(screen.queryByTestId("set-choices")).toBeNull();
    fireEvent.click(screen.getByText("+ Dodaj serię"));
    expect(onAddSet).toHaveBeenCalledWith("item-1", { weight: 60, repetitions: 12, setNumber: 4 });
  });

  it("the suggestion stays on the card for the next set until it equals the last set", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } } }));
    renderCard([set("60", 12)]);
    expect(screen.getByTestId("set-choices").textContent).toContain("62,5 kg × 8");
    cleanup();
    renderCard([set("62.5", 8)]);
    expect(screen.getByTestId("set-choices").textContent).toContain("62,5 kg × 8");
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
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
        isExpanded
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

  it("header: a closed exercise is a row with its number, full name, body parts and planned sets (ADR 080)", () => {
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
    expect(name.parentElement?.parentElement?.textContent).toBe(`2${exercise.name}Nogi, Pośladki · 0 z 3 serii`);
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

  it("header: sets done out of the planned ones; all done: a check and the best set (#304, ADR 080)", () => {
    renderHeader(1);
    expect(screen.getByTestId("workout-item-sets-item-1").textContent).toBe("1 z 3 serii");
    expect(screen.queryByRole("img", { name: "Zrobione" })).toBeNull();
    cleanup();
    localStorage.setItem("progression", JSON.stringify({ defaultSets: 2 }));
    renderHeader(2, true);
    expect(screen.getByTestId("workout-item-sets-item-1").textContent).toBe("2 serie · 60 kg × 8");
    expect(screen.getByRole("img", { name: "Zrobione" })).toBeTruthy();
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
    expect(screen.getByTestId("set-choice-suggested").textContent).toContain("60 kg × 11");
    cleanup();
    renderAdvice(three);
    expect(screen.queryByTestId("set-choices")).toBeNull();
  });

  it("own 4 sets: after 4 logged sets a 5th is offered, with its reason", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true, ranges: { bench: { repMin: 8, repMax: 12 } }, sets: { bench: 4 } }));
    renderAdvice(three);
    expect(screen.getByTestId("set-choices")).toBeTruthy();
    cleanup();
    renderAdvice([...three, { id: "s4", itemId: "item-1", setNumber: 4, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }]);
    expect(screen.getByTestId("set-choices")).toBeTruthy();
    cleanup();
    renderAdvice([...three, { id: "s4", itemId: "item-1", setNumber: 4, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }, { id: "s5", itemId: "item-1", setNumber: 5, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }]);
    expect(screen.queryByTestId("set-choices")).toBeNull();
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

  it("with a logged 80 kg body weight, 2 × 8 at 0 kg on a 6-8 range gets a first added load", () => {
    enable();
    renderBodyweight(80);
    expect(screen.getByTestId("set-choice-suggested").textContent).toContain("2,5 kg × 6");
  });

  it("without a body weight, or with the switch off, no load is advised from 0 kg", () => {
    enable();
    renderBodyweight(null);
    expect(screen.getByTestId("set-choice-suggested").textContent).not.toContain("2,5");
    cleanup();
    enable({ useBodyWeight: false });
    renderBodyweight(80);
    expect(screen.getByTestId("set-choice-suggested").textContent).not.toContain("2,5");
  });

  it("with weight tracking switched off, the logged weight is not used (ADR 053)", () => {
    enable();
    localStorage.setItem("gymgate-weight-button", "0");
    renderBodyweight(80);
    expect(screen.getByTestId("set-choice-suggested").textContent).not.toContain("2,5");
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

  it("brings the new row into view (nearest, smooth) after a one-tap save", () => {
    const scroll = spy();
    const { rerender, container } = render(card([mk("s1", 1)]));
    fireEvent.click(screen.getByTestId("set-choice-last"));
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

describe("WorkoutItemCard after the server numbers a new exercise (#507)", () => {
  it("adds the next set under the new id, not the temporary one", () => {
    const onAddSet = vi.fn();
    const set = { itemId: "", setNumber: 1, weight: "50", repetitions: 8, createdAt: "", updatedAt: "" };
    const card = (id: string, setId: string) => (
      <WorkoutItemCard
        item={makeItem({ id, clientId: "temp_item_1", sets: [{ ...set, id: setId, clientId: "temp_set_1" }] })}
        exerciseNumber={1} isCompleted={false} isExpanded onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop}
        onAddSet={onAddSet} onDeleteExercise={noop} onUpdateExerciseNotes={async () => {}}
      />
    );
    const { rerender } = render(card("temp_item_1", "temp_set_1"));
    rerender(card("item-real", "set-real"));
    fireEvent.click(screen.getAllByRole("button", { name: /50 kg × 8/ }).at(-1)!);
    expect(onAddSet).toHaveBeenCalledWith("item-real", expect.objectContaining({ weight: 50, repetitions: 8 }));
  });
});

describe("what the coach asks for (ADR 177)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });
  const previous = [1, 2, 3].map((setNumber) => ({ setNumber, weight: "60", repetitions: 12 }));
  const tip = (over: object) => ({ weight: null, reps: null, note: null, at: "2026-01-09T00:00:00.000Z", ...over });
  const card = (coachTip: ReturnType<typeof tip> | undefined, item = makeItem(), onAddSet: (...args: unknown[]) => void = noop) => (
    <WorkoutItemCard item={item} exerciseNumber={1} isCompleted={false} isExpanded previousSets={previous} history={{ sessions: [previous, previous], weeklySets: 12, daysSinceLast: 7, daysSinceLastWorkout: 7 }} coachTip={coachTip}
      onToggleExpand={noop} onUpdateSet={noop} onDeleteSet={noop} onAddSet={onAddSet} onDeleteExercise={noop} onUpdateExerciseNotes={vi.fn()} />
  );

  it("looks like the assistant's own, saves in one tap and holds for every set", () => {
    localStorage.setItem("progression", JSON.stringify({ enabled: true }));
    const add = vi.fn();
    const view = render(card(undefined));
    expect(screen.getByTestId("set-choice-suggested").textContent).toContain("Spróbuj");
    view.rerender(card(tip({ weight: 70, reps: 5 }), makeItem(), add));
    expect(screen.getByTestId("progress-tip").textContent).toBe("Ostatnio 60\u00a0kg\u00a0×\u00a012, 12, 12");
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Spróbuj +10 kg 70 kg × 5");
    fireEvent.click(screen.getByTestId("set-choice-suggested"));
    expect(add).toHaveBeenCalledWith("item-1", expect.objectContaining({ weight: 70, repetitions: 5 }));

    const done = [{ id: "s", itemId: "item-1", setNumber: 1, weight: "65", repetitions: 5, createdAt: "", updatedAt: "" }];
    view.rerender(card(tip({ weight: 70, reps: 5 }), makeItem({ sets: done })));
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Spróbuj +5 kg 70 kg × 5");
  });

  it("shows with the assistant off; words alone leave the assistant as it is", () => {
    const view = render(card(tip({ reps: 15 })));
    expect(screen.getByTestId("set-choice-suggested").textContent).toBe("Spróbuj +3 powt. 60 kg × 15");
    expect(screen.queryByTestId("coach-note")).toBeNull();
    localStorage.setItem("progression", JSON.stringify({ enabled: true }));
    view.rerender(card(tip({ note: "Wolniej w dół" })));
    expect(screen.getByTestId("coach-note").textContent).toBe("Uwaga od treneraWolniej w dół");
    expect(screen.getByTestId("set-choice-suggested").textContent).toContain("Spróbuj");
  });
});
