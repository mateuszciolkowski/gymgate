import { fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutItem, WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { ThemeProvider } from "@/theme";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { swapChoices, WorkoutExerciseList } from "./WorkoutExerciseList";

// Swiping a set is covered in swipeDeleteSets.test.tsx; here the rows are plain views.
jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));

const item: WorkoutItem = {
  id: "i1",
  workoutId: "w1",
  exerciseId: "e1",
  orderInWorkout: 1,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
  exercise: { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] },
  sets: [],
};

const props = (over: Partial<Parameters<typeof WorkoutItemCard>[0]> = {}) => ({
  item,
  number: 1,
  canEdit: true,
  isExpanded: true,
  previousSets: [{ setNumber: 1, weight: "60", repetitions: 8 }],
  onToggle: jest.fn(),
  onAddSet: jest.fn(),
  onUpdateSet: jest.fn(),
  onDeleteSet: jest.fn(),
  onDeleteItem: jest.fn(),
  onUpdateNotes: jest.fn(),
  ...over,
});

describe("WorkoutItemCard", () => {
  it("shows the previous session's set as the ready set; the numbers open the editor with it (#333)", async () => {
    const p = props();
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/#1.*60.*8/);
    expect(screen.queryByTestId("draft-weight")).toBeNull();
    await fireEvent.press(screen.getByTestId("ready-set-edit"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("60");
    expect(screen.getByTestId("draft-reps").props.value).toBe("8");
    await fireEvent.changeText(screen.getByTestId("draft-weight"), "62,5");
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 62.5, repetitions: 8 });
  });
  it("the tick saves exactly the ready values; 'Inna seria' opens the editor with them (#333)", async () => {
    const p = props();
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.queryByText("Brak zapisanych serii.")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Zapisz serię"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 60, repetitions: 8 });
    await fireEvent.press(screen.getByText("+ Inna seria"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("60");
    expect(screen.queryByTestId("ready-set")).toBeNull();
  });
  it("the next ready set follows the last logged one and goes away at the planned count", async () => {
    const mk = (n: number) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight: "62.5", repetitions: 7, createdAt: "", updatedAt: "" });
    const p = props();
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1)] }} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/#2.*62,5.*7/);
    await unmount();
    await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1), mk(2), mk(3)] }} />);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    await fireEvent.press(screen.getByText("+ Dodaj serię"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 62.5, repetitions: 7 });
  });
  it("without any known values there is no ready set: '+ Dodaj serię' opens the editor (#167)", async () => {
    const p = props({ previousSets: [] });
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    await fireEvent.press(screen.getByText("+ Dodaj serię"));
    expect(p.onAddSet).not.toHaveBeenCalled();
    expect(screen.getByTestId("draft-weight").props.value).toBe("0");
  });
  it("'Ostatnio' and 'Rekord' are off the card and at the top of the menu", async () => {
    const stats = { exerciseId: "e1", maxWeight: "100", maxWeightReps: 3, lastWeight: "60", lastReps: 8 } as never;
    await renderThemed(<WorkoutItemCard {...props({ stats, lastSetsSummary: "60 kg × 8" })} />);
    expect(screen.queryByText(/Rekord:/)).toBeNull();
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-info-1")).toHaveTextContent("Ostatnio: 60 kg × 8Rekord: 100 kg × 3");
  });
  it("rejects invalid values with the PWA text", async () => {
    const p = props();
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("ready-set-edit"));
    await fireEvent.changeText(screen.getByTestId("draft-reps"), "0");
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(screen.getByText("Wpisz poprawny ciężar (≥0) i powtórzenia (≥1)")).toBeOnTheScreen();
    expect(p.onAddSet).not.toHaveBeenCalled();
  });
  it("is read-only when completed", async () => {
    await renderThemed(<WorkoutItemCard {...props({ canEdit: false })} />);
    expect(screen.queryByTestId("draft-weight")).toBeNull();
    expect(screen.queryByText("+ Dodaj serię")).toBeNull();
  });
  it("shows the carried-over note in the header", async () => {
    await renderThemed(<WorkoutItemCard {...props({ isExpanded: false, item: { ...item, previousNote: "schodź wolniej" } })} />);
    expect(screen.getByText('"schodź wolniej"')).toBeOnTheScreen();
    expect(screen.getByText("Uwaga:")).toBeOnTheScreen();
  });
  it("saves the exercise note trimmed and clears it when empty", async () => {
    const p = props({ item: { ...item, notes: "stara", sets: [{ id: "s1", itemId: "i1", setNumber: 1, weight: "60", repetitions: 8, createdAt: item.createdAt, updatedAt: item.updatedAt }] } });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByText("Edytuj notatkę"));
    expect(screen.getByTestId("item-notes-input-1").props.value).toBe("stara");
    await fireEvent.changeText(screen.getByTestId("item-notes-input-1"), "  nowa  ");
    await fireEvent.press(screen.getByText("Zapisz notatkę"));
    expect(p.onUpdateNotes).toHaveBeenLastCalledWith("i1", "nowa");
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByText("Edytuj notatkę"));
    await fireEvent.changeText(screen.getByTestId("item-notes-input-1"), "   ");
    await fireEvent.press(screen.getByText("Zapisz notatkę"));
    expect(p.onUpdateNotes).toHaveBeenLastCalledWith("i1", "");
  });
  it("cancel keeps the stored note", async () => {
    const p = props({ item: { ...item, notes: "stara" } });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByText("Edytuj notatkę"));
    await fireEvent.changeText(screen.getByTestId("item-notes-input-1"), "zmiana");
    await fireEvent.press(screen.getByTestId("item-notes-cancel-1"));
    expect(p.onUpdateNotes).not.toHaveBeenCalled();
    expect(screen.getByText("stara")).toBeOnTheScreen();
  });
  it("read-only card shows the note but no way to edit it", async () => {
    await renderThemed(<WorkoutItemCard {...props({ canEdit: false, item: { ...item, notes: "tylko odczyt" } })} />);
    expect(screen.getByText("tylko odczyt")).toBeOnTheScreen();
    expect(screen.queryByText("Notatki")).toBeNull();
    expect(screen.queryByTestId("item-more-1")).toBeNull();
  });
  it("the note lives in the menu: 'Dodaj notatkę' without a note, no separate button, a collapsed card opens first (#334)", async () => {
    const p = props({ isExpanded: false });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByText("Dodaj notatkę"));
    expect(p.onToggle).toHaveBeenCalledWith("i1");
  });
  it("an expanded card has no 'Notatki' button any more", async () => {
    await renderThemed(<WorkoutItemCard {...props()} />);
    expect(screen.queryByText("Notatki")).toBeNull();
    expect(screen.queryByTestId("item-notes-toggle-1")).toBeNull();
  });
});

describe("WorkoutItemCard progression suggestion (#125)", () => {
  afterEach(() => setProgressionStore(null));
  const twelves = [{ setNumber: 1, weight: "60", repetitions: 12 }, { setNumber: 2, weight: "60", repetitions: 12 }];

  const after = (...sessions: (typeof twelves)[]) => ({ previousSets: sessions[0], history: { sessions, weeklySets: 12, daysSinceLast: 7, daysSinceLastWorkout: 7 } });

  const enable = (extra = {}) => {
    // The exercise's own range 8–12 (#137), so the cases below keep their numbers.
    const data = new Map([["progression", JSON.stringify({ enabled: true, ranges: { e1: { repMin: 8, repMax: 12 } }, ...extra })]]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
  };

  it("is off by default: the ready set holds the last values, with no explanation (#138)", async () => {
    await renderThemed(<WorkoutItemCard {...props(after(twelves, twelves))} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/60.*12/);
    expect(screen.queryByTestId("ready-set-why")).toBeNull();
  });

  it("switched on, stays silent when the level should be kept (ADR 020)", async () => {
    enable();
    await renderThemed(<WorkoutItemCard {...props(after(twelves))} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/60.*12/);
    expect(screen.queryByTestId("ready-set-why")).toBeNull();
  });

  it("switched on, the ready set holds the suggestion and says why", async () => {
    enable();
    await renderThemed(<WorkoutItemCard {...props(after(twelves, twelves))} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/62,5.*8/);
    expect(screen.getByTestId("ready-set-why")).toHaveTextContent("↗ +2,5 kg, bo ostatnio każda seria doszła do góry zakresu");
    await fireEvent.press(screen.getByTestId("ready-set-edit"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("62,5");
    expect(screen.getByTestId("draft-reps").props.value).toBe("8");
  });

  it("the tick saves the suggestion in one tap (#167)", async () => {
    enable();
    const p = props(after(twelves, twelves));
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByLabelText("Zapisz serię"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 62.5, repetitions: 8 });
    expect(screen.queryByTestId("draft-weight")).toBeNull();
  });

  describe("bodyweight exercise (ADR 039)", () => {
    const pullUp = { ...item, exercise: { ...item.exercise, equipment: "BODYWEIGHT" } };
    const eights = [{ setNumber: 1, weight: "0", repetitions: 8 }, { setNumber: 2, weight: "0", repetitions: 8 }];
    const range = { ranges: { e1: { repMin: 6, repMax: 8 } } };

    it("labels the weight as the added load", async () => {
      await renderThemed(<WorkoutItemCard {...props({ item: pullUp })} />);
      await fireEvent.press(screen.getByTestId("ready-set-edit"));
      expect(screen.getByLabelText("+ obciążenie (kg)")).toBeOnTheScreen();
      expect(screen.queryByText("Ciężar (kg)")).toBeNull();
    });

    it("with 80 kg logged advises the first added load from 0 kg", async () => {
      enable(range);
      await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp, bodyKg: 80 })} />);
      expect(screen.getByTestId("ready-set")).toHaveTextContent(/2,5.*6/);
      expect(screen.getByTestId("ready-set-why")).toHaveTextContent(/↗ \+2,5 kg/);
    });

    it("without a body weight, or with the switch off, does not advise a load", async () => {
      enable(range);
      const { unmount } = await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp })} />);
      expect(screen.getByTestId("ready-set-why")).not.toHaveTextContent("kg");
      await unmount();
      enable({ ...range, useBodyWeight: false });
      await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp, bodyKg: 80 })} />);
      expect(screen.getByTestId("ready-set-why")).not.toHaveTextContent("kg");
    });
  });

  it("follows the exercise's default range: chest only is single-joint, 8–12 (#137)", async () => {
    enable({ ranges: {} });
    const tens = [{ setNumber: 1, weight: "60", repetitions: 10 }];
    await renderThemed(<WorkoutItemCard {...props(after(tens, tens))} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/60.*11/);
  });

  it("the exercise's own number of sets lets one more set be offered, with its reason (#304)", async () => {
    const fours = [1, 2, 3, 4].map((n) => ({ setNumber: n, weight: "60", repetitions: 10 }));
    const history = { sessions: [fours, fours, fours], weeklySets: 4, daysSinceLast: 7, daysSinceLastWorkout: 7 };
    const logged = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, itemId: "i1", setNumber: i + 1, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }));
    enable();
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ previousSets: fours, history, item: { ...item, sets: logged(3) } })} />);
    expect(screen.queryByTestId("ready-set")).toBeNull();
    await unmount();
    enable({ sets: { e1: 4 } });
    await renderThemed(<WorkoutItemCard {...props({ previousSets: fours, history, item: { ...item, sets: logged(4) } })} />);
    expect(screen.getByTestId("ready-set")).toHaveTextContent(/#5/);
    expect(screen.getByTestId("ready-set-why")).toHaveTextContent("↗ Dodatkowa seria, bo wynik stoi od trzech treningów");
  });

  it("header shows progress towards the planned sets and marks it done (#304)", async () => {
    const set = (n: number) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" });
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets: [set(1)] } })} />);
    expect(screen.getByTestId("item-sets-progress-1")).toHaveTextContent("· 1/3 serie");
    await unmount();
    enable({ sets: { e1: 2 } });
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets: [set(1), set(2)] }, canEdit: false })} />);
    expect(screen.getByTestId("item-sets-progress-1")).toHaveTextContent("· ✓ 2/2 serie");
  });

  it("shows a saved set's weight with the decimal comma (#193)", async () => {
    const withSet = { ...item, sets: [{ id: "s1", itemId: "i1", setNumber: 1, weight: "62.5", repetitions: 8, createdAt: "", updatedAt: "" }] };
    await renderThemed(<WorkoutItemCard {...props({ item: withSet })} />);
    expect(screen.getAllByText("62,5").length).toBeGreaterThan(0);
  });
  it("shows the photo thumbnail that opens the photo without toggling the card (#297)", async () => {
    const photos = [{ id: "p1", photoStage: "START", photoUrl: "/photos/p1.jpg" }];
    const p = props({ isExpanded: false, item: { ...item, exercise: { ...item.exercise, photos } } as WorkoutItem });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByLabelText("Pokaż zdjęcie"));
    expect(p.onToggle).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Pozycja startowa")).toBeOnTheScreen();
  });
});

describe("'⋯' more actions (#304)", () => {
  it("keeps swap and delete off the header and runs both from the sheet without toggling the card", async () => {
    const p = props({ isExpanded: false });
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.queryByText("Zamień")).toBeNull();
    expect(screen.queryByTestId("item-delete-1")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Więcej akcji"));
    expect(p.onToggle).not.toHaveBeenCalled();
    expect(screen.getByText("Anuluj")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("item-delete-1"));
    expect(p.onDeleteItem).toHaveBeenCalledWith("i1");
    expect(screen.queryByTestId("item-delete-1")).toBeNull();
    await unmount();

    const plan = { id: "p1", name: "Plan", creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: "", updatedAt: "", items: [{ id: "pi1", planId: "p1", exerciseId: "e1", orderInPlan: 0, alternatives: [{ id: "e2", name: "Hantle" }], exercise: item.exercise }] } as WorkoutPlan;
    await renderThemed(
      <WorkoutExerciseList items={[item]} isCompleted={false} canEdit expanded={null} stats={new Map()} latestSetsByExerciseId={new Map()} previousSetsByExerciseId={new Map()} historyByExerciseId={null} swapPlan={plan} onSwap={jest.fn()} onToggle={jest.fn()} onAddSet={jest.fn()} onUpdateSet={jest.fn()} onDeleteSet={jest.fn()} onDeleteItem={jest.fn()} onUpdateNotes={jest.fn()} />
    );
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByTestId("item-swap-1"));
    // Opens once the '⋯' window is gone (iOS fade-out).
    expect(await screen.findByText("Zamień ćwiczenie")).toBeOnTheScreen();
  });

  it("shows no '⋯' when nothing can be done", async () => {
    await renderThemed(<WorkoutItemCard {...props({ canEdit: false })} />);
    expect(screen.queryByTestId("item-more-1")).toBeNull();
  });
});

describe("'Zamień' (#295)", () => {
  const plan = {
    id: "p1", name: "Plan", creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: "", updatedAt: "",
    items: [
      { id: "pi1", planId: "p1", exerciseId: "e1", orderInPlan: 0, alternativeExerciseIds: ["e2", "gone"], alternatives: [{ id: "e2", name: "Hantle" }], exercise: { id: "e1", name: "Wyciskanie", muscleGroups: [] } },
      { id: "pi2", planId: "p1", exerciseId: "e9", orderInPlan: 1, alternatives: [], exercise: { id: "e9", name: "Bez zamiennika", muscleGroups: [] } },
    ],
  } as WorkoutPlan;
  const set = { id: "s1", itemId: "i1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" };

  it("the choices are the rest of the plan slot, from the plan exercise or from an alternative", () => {
    expect(swapChoices(plan, "e1")).toEqual([{ id: "e2", name: "Hantle" }]);
    expect(swapChoices(plan, "e2")).toEqual([{ id: "e1", name: "Wyciskanie" }]);
    expect(swapChoices(plan, "e9")).toEqual([]);
    expect(swapChoices(plan, "other")).toEqual([]);
    expect(swapChoices(null, "e1")).toEqual([]);
  });

  const list = (over: { items?: WorkoutItem[]; swapPlan?: WorkoutPlan | null }) => {
    const onSwap = jest.fn();
    const onToggle = jest.fn();
    const ui = (
      <WorkoutExerciseList
        items={over.items ?? [item]}
        isCompleted={false}
        canEdit
        expanded={null}
       
        stats={new Map()}
        latestSetsByExerciseId={new Map()}
        previousSetsByExerciseId={new Map()}
        historyByExerciseId={null}
        swapPlan={over.swapPlan}
        onSwap={onSwap}
        onToggle={onToggle}
        onAddSet={jest.fn()}
        onUpdateSet={jest.fn()}
        onDeleteSet={jest.fn()}
        onDeleteItem={jest.fn()}
        onUpdateNotes={jest.fn()}
      />
    );
    return { ui, onSwap, onToggle };
  };

  it("shows only with a plan, no saved sets and a slot with alternatives", async () => {
    for (const over of [
      { swapPlan: null }, // no plan, or the workout is completed (the screen passes null)
      { swapPlan: plan, items: [{ ...item, sets: [set] }] },
      { swapPlan: plan, items: [{ ...item, exerciseId: "e9", exercise: { id: "e9", name: "Bez zamiennika", muscleGroups: [] } }] },
    ]) {
      const { unmount } = await renderThemed(list(over).ui);
      await fireEvent.press(screen.getByTestId("item-more-1"));
      expect(screen.queryByTestId("item-swap-1")).toBeNull();
      await unmount();
    }
    await renderThemed(list({ swapPlan: plan, items: [{ ...item, exerciseId: "e2", exercise: { id: "e2", name: "Hantle", muscleGroups: [] } }] }).ui);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-swap-1")).toHaveTextContent("Zamień na alternatywę");
  });

  it("opens 'Zamień ćwiczenie' without toggling the card and swaps to the chosen exercise", async () => {
    const l = list({ swapPlan: plan });
    await renderThemed(l.ui);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByTestId("item-swap-1"));
    expect(l.onToggle).not.toHaveBeenCalled();
    expect(await screen.findByText("Zamień ćwiczenie")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("item-swap-choice-e2"));
    expect(l.onSwap).toHaveBeenCalledWith("i1", "e2");
    expect(screen.queryByText("Zamień ćwiczenie")).toBeNull();
  });
});

describe("WorkoutItemCard reveals a set added by a tap (#345)", () => {
  const mk = (id: string, n: number) => ({ id, itemId: "i1", setNumber: n, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" });
  // rerender replaces the whole tree, so the providers come along.
  const wrap = (ui: React.ReactElement) => (
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ThemeProvider storage={{ getItemSync: () => null, setItemSync: () => undefined }}>{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
  const withSets = (sets: WorkoutItem["sets"]) => ({ ...item, sets });

  it("calls onRevealRow with the new row after the tick", async () => {
    const p = props({ item: withSets([mk("s1", 1)]) });
    const onRevealRow = jest.fn();
    const { rerender } = await renderThemed(<WorkoutItemCard {...p} onRevealRow={onRevealRow} />);
    await fireEvent.press(screen.getByLabelText("Zapisz serię"));
    expect(onRevealRow).not.toHaveBeenCalled();
    await rerender(wrap(<WorkoutItemCard {...p} item={withSets([mk("s1", 1), mk("s2", 2)])} onRevealRow={onRevealRow} />));
    expect(onRevealRow).toHaveBeenCalledTimes(1);
  });

  it("does not for a set that arrives without a tap (sync)", async () => {
    const p = props({ item: withSets([mk("s1", 1)]) });
    const onRevealRow = jest.fn();
    const { rerender } = await renderThemed(<WorkoutItemCard {...p} onRevealRow={onRevealRow} />);
    await rerender(wrap(<WorkoutItemCard {...p} item={withSets([mk("s1", 1), mk("s2", 2)])} onRevealRow={onRevealRow} />));
    expect(onRevealRow).not.toHaveBeenCalled();
  });
});

describe("WorkoutExerciseList empty state with a plan (#337)", () => {
  const list = (extra: object) => (
    <WorkoutExerciseList items={[]} isCompleted={false} canEdit expanded={null} stats={new Map()} latestSetsByExerciseId={new Map()} previousSetsByExerciseId={new Map()} historyByExerciseId={null} onToggle={jest.fn()} onAddSet={jest.fn()} onUpdateSet={jest.fn()} onDeleteSet={jest.fn()} onDeleteItem={jest.fn()} onUpdateNotes={jest.fn()} {...extra} />
  );
  it("offers the whole plan and the next exercise", async () => {
    const onAddAll = jest.fn();
    const onAddNext = jest.fn();
    await renderThemed(list({ planRemaining: { count: 6, nextName: "Przysiad" }, onAddAll, onAddNext }));
    expect(screen.getByText("Kolejne z planu: Przysiad")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Dodaj cały plan (6)"));
    await fireEvent.press(screen.getByText("Dodaj następne"));
    expect(onAddAll).toHaveBeenCalledTimes(1);
    expect(onAddNext).toHaveBeenCalledTimes(1);
  });
  it("keeps the hint without a plan", async () => {
    await renderThemed(list({}));
    expect(screen.getByText("Kliknij „Dodaj ćwiczenie” na dole ekranu")).toBeOnTheScreen();
  });
});
