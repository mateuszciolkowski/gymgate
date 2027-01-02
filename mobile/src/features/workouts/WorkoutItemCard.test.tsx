import { StyleSheet, Text } from "react-native";
import { fireEvent, screen, within } from "@testing-library/react-native";
import type { WorkoutItem, WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { ThemeProvider } from "@/theme";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { saveOpenNotes } from "./openNotes";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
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
  it("says the same set of the last workout and the rep range, with the suggestions off (ADR 185)", async () => {
    const mk = (n: number, weight: string) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 8, createdAt: "", updatedAt: "" });
    const previousSets = [{ setNumber: 1, weight: "75", repetitions: 8 }, { setNumber: 2, weight: "92.5", repetitions: 7 }];
    const p = { ...props({ previousSets }), onPlannedSetsDone: jest.fn() };
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1, "75")] }} />);
    expect(screen.getByTestId("set-before")).toHaveTextContent("· ostatnio 92,5 kg × 7", { normalizer: (t) => t.replace(/\u00a0/g, " ").trim() });
    expect(screen.getByText(/1 z 3 serii · \d+-\d+ powt\./)).toBeOnTheScreen();
    await unmount();
    await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1, "75"), mk(2, "75")] }} />);
    expect(screen.queryByTestId("set-before")).toBeNull();
  });
  it("asks about 600 kg and 'Popraw' opens that set's editor (ADR 185)", async () => {
    const sets = [{ id: "s1", itemId: "i1", setNumber: 1, weight: "600", repetitions: 8, createdAt: "", updatedAt: "" }];
    const history = { sessions: [[{ setNumber: 1, weight: "60", repetitions: 8 }]], weeklySets: 1, daysSinceLast: 7, daysSinceLastWorkout: 7 };
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets }, history })} />);
    expect(screen.getByText("600\u00a0kg? Ostatnio 60\u00a0kg.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("set-fix-1"));
    expect(screen.getByDisplayValue("600")).toBeOnTheScreen();
  });
  it("marks the best set that beats every finished workout, only while the workout is in progress (#613)", async () => {
    const set = (id: string, setNumber: number, weight: string) => ({ id, itemId: "i1", setNumber, weight, repetitions: 5, createdAt: item.createdAt, updatedAt: item.updatedAt });
    const sets = [set("s1", 1, "80"), set("s2", 2, "85")];
    const recordOf = () => 1;
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets }, recordOf })} />);
    expect(screen.queryByTestId("set-record-1")).toBeNull();
    expect(screen.getByTestId("set-record-2")).toHaveTextContent("Rekord");
    await unmount();
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets } })} />);
    expect(screen.queryByTestId("set-record-2")).toBeNull();
  });
  it("shows 'Powtórz' with the previous session's values and 'Wpisz inny wynik', nothing pre-selected (#333)", async () => {
    await renderThemed(<WorkoutItemCard {...props()} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz60 kg × 8");
    expect(screen.getByTestId("add-set-1")).toHaveTextContent("Wpisz inny wynik");
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.queryByTestId("draft-weight")).toBeNull();
    expect(screen.queryByText("Brak zapisanych serii.")).toBeNull();
  });
  it("'Powtórz' saves the values in one tap", async () => {
    const p = props();
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("set-choice-last"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 60, repetitions: 8 });
    expect(screen.queryByTestId("draft-weight")).toBeNull();
  });
  it("'Wpisz inny wynik' opens the editor with the last values: saved as they are, or what is typed (ADR 087)", async () => {
    const p = props();
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("add-set-1"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("60");
    expect(screen.getByTestId("draft-reps").props.value).toBe("8");
    expect(screen.queryByTestId("set-choices")).toBeNull();
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 60, repetitions: 8 });
    await fireEvent.press(screen.getByTestId("add-set-1"));
    await fireEvent.changeText(screen.getByTestId("draft-weight"), "62,5");
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 62.5, repetitions: 8 });
  });
  it("after a deleted middle set the rows and the next set are numbered without a gap", async () => {
    const mk = (n: number) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight: "62.5", repetitions: 7, createdAt: "", updatedAt: "" });
    await renderThemed(<WorkoutItemCard {...props()} item={{ ...item, sets: [mk(1), mk(3)] }} />);
    for (const name of ["Seria 1", "Seria 2", "Seria 3 z 3"]) expect(screen.getByText(name)).toBeOnTheScreen();
  });
  it("the next 'Powtórz' follows the last logged set and the choices go away at the planned count", async () => {
    const mk = (n: number) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight: "62.5", repetitions: 7, createdAt: "", updatedAt: "" });
    const p = props();
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1)] }} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz62,5 kg × 7");
    await unmount();
    await renderThemed(<WorkoutItemCard {...p} item={{ ...item, sets: [mk(1), mk(2), mk(3)] }} />);
    expect(screen.queryByTestId("set-choices")).toBeNull();
    await fireEvent.press(screen.getByText("+ Dodaj serię"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 62.5, repetitions: 7 });
  });
  it("without any known values only 'Wpisz wynik' is shown and it opens the editor with an empty weight (#167, ADR 091)", async () => {
    const p = props({ previousSets: [] });
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.queryByTestId("set-choice-last")).toBeNull();
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    await fireEvent.press(screen.getByText("Wpisz wynik"));
    expect(screen.getByTestId("draft-weight").props.value).toBe("");
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(p.onAddSet).not.toHaveBeenCalled();
  });
  it("a saved set can still be edited", async () => {
    const saved = { id: "s1", itemId: "i1", setNumber: 1, weight: "60", repetitions: 8, createdAt: item.createdAt, updatedAt: item.updatedAt };
    const p = props({ item: { ...item, sets: [saved] } });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByLabelText("Edytuj serię 1: 60 kg × 8"));
    await fireEvent.changeText(screen.getByTestId("set-1-weight"), "65");
    await fireEvent.press(screen.getByTestId("set-1-confirm"));
    expect(p.onUpdateSet).toHaveBeenCalledWith("s1", { weight: 65 });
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
    await fireEvent.press(screen.getByTestId("add-set-1"));
    await fireEvent.changeText(screen.getByTestId("draft-weight"), "60");
    await fireEvent.changeText(screen.getByTestId("draft-reps"), "0");
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(screen.getByText("Wpisz ciężar od 0 do 9999,99 kg i co najmniej 1 powtórzenie")).toBeOnTheScreen();
    expect(p.onAddSet).not.toHaveBeenCalled();
  });
  it("is read-only when completed", async () => {
    await renderThemed(<WorkoutItemCard {...props({ canEdit: false })} />);
    expect(screen.queryByTestId("draft-weight")).toBeNull();
    expect(screen.queryByText("+ Dodaj serię")).toBeNull();
  });
  it("shows the carried-over note in the header", async () => {
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, previousNote: "schodź wolniej" } })} />);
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
  it("a note being typed is saved on finishing and on leaving the screen, once; a cancelled one is not", async () => {
    const p = props({ item: { ...item, notes: "stara" } });
    const view = await renderThemed(<WorkoutItemCard {...p} />);
    const edit = async (text: string) => {
      await fireEvent.press(screen.getByTestId("item-more-1"));
      await fireEvent.press(screen.getByText("Edytuj notatkę"));
      await fireEvent.changeText(screen.getByTestId("item-notes-input-1"), text);
    };
    await edit("odrzucona");
    await fireEvent.press(screen.getByTestId("item-notes-cancel-1"));
    await edit("Ławka na 4 ");
    saveOpenNotes();
    saveOpenNotes();
    expect((p.onUpdateNotes as jest.Mock).mock.calls).toEqual([["i1", "Ławka na 4"]]);
    await fireEvent.changeText(screen.getByTestId("item-notes-input-1"), "Ławka na 5");
    await view.unmount();
    expect((p.onUpdateNotes as jest.Mock).mock.calls.slice(1)).toEqual([["i1", "Ławka na 5"]]);
    saveOpenNotes();
    expect(p.onUpdateNotes).toHaveBeenCalledTimes(2);
  });
  it("read-only card shows the note but no way to edit it", async () => {
    await renderThemed(<WorkoutItemCard {...props({ canEdit: false, item: { ...item, notes: "tylko odczyt" } })} />);
    expect(screen.getByText("tylko odczyt")).toBeOnTheScreen();
    expect(screen.queryByText("Notatki")).toBeNull();
    expect(screen.queryByTestId("item-more-1")).toBeNull();
  });
  it("the note lives in the menu: 'Dodaj notatkę' without a note, no separate button (#334)", async () => {
    await renderThemed(<WorkoutItemCard {...props()} />);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByText("Dodaj notatkę"));
    expect(screen.getByTestId("item-notes-input-1")).toBeOnTheScreen();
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

  const enable = (extra = {}, device: Record<string, string> = {}) => {
    // The exercise's own range 8-12 (#137), so the cases below keep their numbers.
    const data = new Map([["progression", JSON.stringify({ enabled: true, ranges: { e1: { repMin: 8, repMax: 12 } }, ...extra })], ...Object.entries(device)]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
  };

  it("is off by default: only 'Powtórz' and 'Wpisz inny wynik', no 'Spróbuj' (#138)", async () => {
    await renderThemed(<WorkoutItemCard {...props(after(twelves, twelves))} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz60 kg × 12");
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.getByTestId("set-choices").children).toHaveLength(2);
  });

  it("switched on, stays silent when the level should be kept (ADR 020)", async () => {
    enable();
    await renderThemed(<WorkoutItemCard {...props(after(twelves))} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz60 kg × 12");
    expect(screen.queryByTestId("set-choice-suggested")).toBeNull();
    expect(screen.getByTestId("set-choices").children).toHaveLength(2);
  });

  it("switched on, two equal buttons that save, 'Wpisz inny wynik' below them (ADR 101)", async () => {
    enable();
    await renderThemed(<WorkoutItemCard {...props(after(twelves, twelves))} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz60 kg × 12");
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent("Spróbuj +2,5 kg62,5 kg × 8");
    expect(screen.getByTestId("add-set-1")).toHaveTextContent("Wpisz inny wynik");
    expect(StyleSheet.flatten(screen.getByTestId("set-choice-suggested").props.style)).toEqual(StyleSheet.flatten(screen.getByTestId("set-choice-last").props.style));
    expect(screen.getByText("Seria 1 z 3")).toBeOnTheScreen();
    expect(screen.getByText("Dotknij, żeby zapisać")).toBeOnTheScreen();
  });

  it("the line under the heading: the last session, then how many more, nothing after 'Powtórz' (ADR 101)", async () => {
    enable();
    const logged = (weight: string, repetitions: number) => ({ ...props(after(twelves, twelves)), item: { ...item, sets: [{ id: "tip1", itemId: "i1", setNumber: 1, weight, repetitions, createdAt: "", updatedAt: "" }] } });
    const first = await renderThemed(<WorkoutItemCard {...props(after(twelves, twelves))} />);
    expect(screen.getByTestId("progress-tip")).toHaveTextContent("Ostatnio 60 kg × 12, 12");
    await first.unmount();
    const second = await renderThemed(<WorkoutItemCard {...logged("62.5", 8)} />);
    expect(screen.getByTestId("progress-tip")).toHaveTextContent("Jeszcze 2 razy to samo");
    await second.unmount();
    await renderThemed(<WorkoutItemCard {...logged("60", 12)} />);
    expect(screen.queryByTestId("progress-tip")).toBeNull();
  });

  it("after a suggested weight that got too heavy 'Lżej' saves the last weight (ADR 101)", async () => {
    enable();
    const mk = (n: number, repetitions: number) => ({ id: `h${n}`, itemId: "i1", setNumber: n, weight: "62.5", repetitions, createdAt: "", updatedAt: "" });
    const p = props({ ...after(twelves, twelves), item: { ...item, sets: [mk(1, 8), mk(2, 6)] } });
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent("Lżej60 kg × 12");
    await fireEvent.press(screen.getByTestId("set-choice-suggested"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 60, repetitions: 12 });
  });

  it("'Spróbuj' saves the suggestion in one tap (#167)", async () => {
    enable();
    const p = props(after(twelves, twelves));
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("set-choice-suggested"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 62.5, repetitions: 8 });
    expect(screen.queryByTestId("draft-weight")).toBeNull();
  });

  describe("bodyweight exercise (ADR 039)", () => {
    const pullUp = { ...item, exercise: { ...item.exercise, equipment: "BODYWEIGHT" } };
    const eights = [{ setNumber: 1, weight: "0", repetitions: 8 }, { setNumber: 2, weight: "0", repetitions: 8 }];
    const range = { ranges: { e1: { repMin: 6, repMax: 8 } } };

    it("labels the weight as the added load", async () => {
      await renderThemed(<WorkoutItemCard {...props({ item: pullUp })} />);
      await fireEvent.press(screen.getByTestId("add-set-1"));
      expect(screen.getByLabelText("+ obciążenie (kg)")).toBeOnTheScreen();
      expect(screen.queryByText("Ciężar (kg)")).toBeNull();
    });

    it("with 80 kg logged advises the first added load from 0 kg", async () => {
      enable(range);
      await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp, bodyKg: 80 })} />);
      expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent("Spróbuj +2,5 kg2,5 kg × 6");
    });

    it("without a body weight, or with the switch off, does not advise a load", async () => {
      enable(range);
      const { unmount } = await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp })} />);
      expect(screen.getByTestId("set-choice-suggested")).not.toHaveTextContent("2,5");
      await unmount();
      enable({ ...range, useBodyWeight: false });
      await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp, bodyKg: 80 })} />);
      expect(screen.getByTestId("set-choice-suggested")).not.toHaveTextContent("2,5");
    });

    it("with weight tracking switched off, the logged weight is not used (ADR 053)", async () => {
      enable(range, { "gymgate-weight-button": "0" });
      await renderThemed(<WorkoutItemCard {...props({ ...after(eights, eights), item: pullUp, bodyKg: 80 })} />);
      expect(screen.getByTestId("set-choice-suggested")).not.toHaveTextContent("2,5");
    });
  });

  it("follows the exercise's default range: chest only is single-joint, 8-12 (#137)", async () => {
    enable({ ranges: {} });
    const tens = [{ setNumber: 1, weight: "60", repetitions: 10 }];
    await renderThemed(<WorkoutItemCard {...props(after(tens, tens))} />);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent("Spróbuj +1 powt.60 kg × 11");
  });

  it("the exercise's own number of sets lets one more set be offered, (#304)", async () => {
    const fours = [1, 2, 3, 4].map((n) => ({ setNumber: n, weight: "60", repetitions: 10 }));
    const history = { sessions: [fours, fours, fours], weeklySets: 4, daysSinceLast: 7, daysSinceLastWorkout: 7 };
    const logged = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, itemId: "i1", setNumber: i + 1, weight: "60", repetitions: 10, createdAt: "", updatedAt: "" }));
    enable();
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ previousSets: fours, history, item: { ...item, sets: logged(3) } })} />);
    expect(screen.queryByTestId("set-choices")).toBeNull();
    await unmount();
    enable({ sets: { e1: 4 } });
    await renderThemed(<WorkoutItemCard {...props({ previousSets: fours, history, item: { ...item, sets: logged(4) } })} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent("Powtórz60 kg × 10");
  });

  it("header shows progress towards the planned sets and marks it done (#304)", async () => {
    const set = (n: number) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight: "60", repetitions: 8, createdAt: "", updatedAt: "" });
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets: [set(1)] } })} />);
    expect(screen.getByTestId("item-sets-progress-1")).toHaveTextContent("Klatka · 1 z 3 serii");
    await unmount();
    enable({ sets: { e1: 2 } });
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets: [set(1), set(2)] }, canEdit: false })} />);
    expect(screen.getByTestId("item-sets-progress-1")).toHaveTextContent("Klatka · 2 z 2 serii");
  });

  it("the header says whether it is open, and '⋯' lies beside it, not inside", async () => {
    await renderThemed(<WorkoutItemCard {...props()} />);
    const header = screen.getByTestId("item-header-1");
    expect(header.props.accessibilityState).toMatchObject({ expanded: true });
    expect(within(header).queryByTestId("item-more-1")).toBeNull();
    expect(screen.getByTestId("item-more-1")).toBeOnTheScreen();
  });

  it("shows a saved set's weight with the decimal comma (#193)", async () => {
    const withSet = { ...item, sets: [{ id: "s1", itemId: "i1", setNumber: 1, weight: "62.5", repetitions: 8, createdAt: "", updatedAt: "" }] };
    await renderThemed(<WorkoutItemCard {...props({ item: withSet })} />);
    expect(screen.getAllByText("62,5").length).toBeGreaterThan(0);
  });
  it("shows the photo thumbnail that opens the photo without toggling the card (#297)", async () => {
    const photos = [{ id: "p1", photoStage: "START", photoUrl: "/photos/p1.jpg" }];
    const p = props({ item: { ...item, exercise: { ...item.exercise, photos } } as WorkoutItem });
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByLabelText("Pokaż zdjęcie"));
    expect(p.onToggle).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Pozycja startowa")).toBeOnTheScreen();
  });
});

describe("exercises of a workout (ADR 080)", () => {
  const set = { id: "s1", itemId: "i1", setNumber: 1, weight: "67.5", repetitions: 8, createdAt: "", updatedAt: "" };
  const items = ["i1", "i2", "i3"].map((id, n) => ({ ...item, id, orderInWorkout: n, exerciseId: id, exercise: { ...item.exercise, id, name: `Ćwiczenie ${id}` } }));
  const list = (expanded: string | null) => (
    <WorkoutExerciseList items={items} isCompleted={false} canEdit expanded={expanded} stats={new Map()} latestSetsByExerciseId={new Map()} previousSetsByExerciseId={new Map()} historyByExerciseId={null} onToggle={jest.fn()} onAddSet={jest.fn()} onUpdateSet={jest.fn()} onDeleteSet={jest.fn()} onDeleteItem={jest.fn()} onUpdateNotes={jest.fn()} />
  );
  const corners = (n: number) => {
    const s = StyleSheet.flatten(screen.getByTestId(`item-card-${n}`).props.style);
    return [s.borderTopLeftRadius ?? s.borderRadius, s.borderBottomLeftRadius ?? s.borderRadius].map((r) => r > 0);
  };

  it("a closed exercise is one row without '⋯'; a done one has a check and its best set", async () => {
    setProgressionStore({ getItemSync: () => JSON.stringify({ defaultSets: 1 }), setItemSync: () => undefined });
    await renderThemed(<WorkoutItemCard {...props({ isExpanded: false, item: { ...item, sets: [set] } })} />);
    setProgressionStore(null);
    expect(screen.getByTestId("item-done-1")).toBeOnTheScreen();
    expect(screen.getByTestId("item-sets-progress-1")).toHaveTextContent("1 seria · 67,5 kg × 8");
    expect(screen.queryByTestId("item-more-1")).toBeNull();
  });

  it("joins closed neighbours into one card; the open one stands out alone", async () => {
    const { unmount } = await renderThemed(list(null));
    expect([corners(1), corners(2), corners(3)]).toEqual([[true, false], [false, false], [false, true]]);
    await unmount();
    await renderThemed(list("i1"));
    expect([corners(1), corners(2), corners(3)]).toEqual([[true, true], [true, false], [false, true]]);
  });

  it("names the next set, and the whole saved row edits it", async () => {
    await renderThemed(<WorkoutItemCard {...props({ item: { ...item, sets: [set] } })} />);
    expect(screen.getByText("Seria 2 z 3")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Edytuj serię 1: 67,5 kg × 8"));
    expect(screen.getByTestId("set-1-weight").props.value).toBe("67,5");
  });
});

describe("'⋯' more actions (#304)", () => {
  it("keeps swap and delete off the header and runs both from the sheet without toggling the card", async () => {
    const p = props();
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.queryByText("Zamień")).toBeNull();
    expect(screen.queryByTestId("item-delete-1")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Więcej akcji"));
    expect(p.onToggle).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("item-delete-1"));
    expect(p.onDeleteItem).toHaveBeenCalledWith("i1");
    expect(screen.queryByTestId("item-delete-1")).toBeNull();
    await unmount();

    const plan = { id: "p1", name: "Plan", creatorUserId: "u1", isPublic: false, isFavorite: false, createdAt: "", updatedAt: "", items: [{ id: "pi1", planId: "p1", exerciseId: "e1", orderInPlan: 0, alternatives: [{ id: "e2", name: "Hantle" }], exercise: item.exercise }] } as WorkoutPlan;
    await renderThemed(
      <WorkoutExerciseList items={[item]} isCompleted={false} canEdit expanded="i1" stats={new Map()} latestSetsByExerciseId={new Map()} previousSetsByExerciseId={new Map()} historyByExerciseId={null} swapPlan={plan} onSwap={jest.fn()} onToggle={jest.fn()} onAddSet={jest.fn()} onUpdateSet={jest.fn()} onDeleteSet={jest.fn()} onDeleteItem={jest.fn()} onUpdateNotes={jest.fn()} />
    );
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByTestId("item-swap-1"));
    // Opens once the '⋯' window is gone (iOS fade-out).
    expect(await screen.findByText("Zamień ćwiczenie")).toBeOnTheScreen();
  });

  it("keeps rare actions behind 'Więcej', and a single one in the menu itself (#634)", async () => {
    const onToggleTimed = jest.fn();
    const header = (rare: object) => <WorkoutItemHeader item={item} number={1} isExpanded canEdit canSwap={false} onOpenSwap={jest.fn()} onDelete={jest.fn()} {...rare} />;
    const { unmount } = await renderThemed(header({ onToggleTimed, onLinkSuperset: jest.fn() }));
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.queryByTestId("item-measure-1")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-rare-1"));
    expect(screen.queryByTestId("item-delete-1")).toBeNull();
    await fireEvent.press(screen.getByTestId("modal-back"));
    expect(screen.getByTestId("item-delete-1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("item-rare-1"));
    await fireEvent.press(screen.getByTestId("item-measure-1"));
    expect(onToggleTimed).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.getByTestId("item-delete-1")).toBeOnTheScreen();
    await unmount();
    await renderThemed(header({ onToggleTimed }));
    await fireEvent.press(screen.getByTestId("item-more-1"));
    expect(screen.queryByTestId("item-rare-1")).toBeNull();
    expect(screen.getByTestId("item-measure-1")).toBeOnTheScreen();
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
        expanded="i1"
       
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
    await fireEvent.press(screen.getByTestId("set-choice-last"));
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
    expect(screen.getByText("Pierwsze: Przysiad")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Dodaj wszystkie (6)"));
    await fireEvent.press(screen.getByText("Po kolei"));
    expect(onAddAll).toHaveBeenCalledTimes(1);
    expect(onAddNext).toHaveBeenCalledTimes(1);
  });
  it("offers add-all only on the empty workout, not for one left or once an exercise is in (#383, #384)", async () => {
    await renderThemed(list({ planRemaining: { count: 1 }, onAddAll: jest.fn(), onAddNext: jest.fn() }));
    expect(screen.queryByText(/Dodaj wszystkie/)).toBeNull();
  });
  it("without a plan it suggests the first exercise; a plan with exercises left goes first (ADR 141)", async () => {
    const firstExercise = <Text>Od czego zaczynasz?</Text>;
    const view = await renderThemed(list({ firstExercise }));
    expect(screen.getByText("Od czego zaczynasz?")).toBeOnTheScreen();
    await view.unmount();
    await renderThemed(list({ firstExercise, planRemaining: { count: 2 }, onAddAll: jest.fn(), onAddNext: jest.fn() }));
    expect(screen.queryByText("Od czego zaczynasz?")).toBeNull();
  });
});

describe("what the coach asks for (ADR 177)", () => {
  const previous = [1, 2, 3].map((setNumber) => ({ setNumber, weight: "60", repetitions: 12 }));
  const tip = (over: object) => ({ weight: null, reps: null, note: null, at: "2026-01-01T00:00:00.000Z", ...over });
  const card = (over: Partial<Parameters<typeof WorkoutItemCard>[0]>) => props({ previousSets: previous, history: { sessions: [previous, previous], weeklySets: 12, daysSinceLast: 7, daysSinceLastWorkout: 7 }, ...over });
  const assistant = (enabled: boolean) => setProgressionStore({ getItemSync: (key) => (key === "progression" ? JSON.stringify({ enabled }) : null), setItemSync: () => undefined });
  afterEach(() => setProgressionStore(null));

  it("looks like the assistant's own and saves in one tap", async () => {
    assistant(true);
    const { unmount } = await renderThemed(<WorkoutItemCard {...card({})} />);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/Spróbuj/);
    await unmount();
    const p = card({ coachTip: tip({ weight: 70, reps: 5 }) });
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("progress-tip")).toHaveTextContent(/^Ostatnio 60\skg\s×\s12, 12, 12$/);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/^Spróbuj \+10 kg/);
    await fireEvent.press(screen.getByTestId("set-choice-suggested"));
    expect(p.onAddSet).toHaveBeenLastCalledWith("i1", { weight: 70, repetitions: 5 });
  });

  it("shows with the assistant off; words alone leave the assistant as it is", async () => {
    assistant(false);
    const { unmount } = await renderThemed(<WorkoutItemCard {...card({ coachTip: tip({ reps: 15 }) })} />);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/^Spróbuj \+3 powt\.\s*60 kg × 15$/);
    await unmount();
    assistant(true);
    await renderThemed(<WorkoutItemCard {...card({ coachTip: tip({ note: "Wolniej w dół" }) })} />);
    expect(screen.getByTestId("coach-note")).toHaveTextContent("Uwaga od treneraWolniej w dół");
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/Spróbuj/);
  });
});
