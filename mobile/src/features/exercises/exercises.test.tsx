import { fireEvent, screen, within } from "@testing-library/react-native";
import { eq } from "drizzle-orm";
import { addItem, addSet, completeWorkout, createWorkout, getExercise, listExercises } from "@/db/repositories";
import { exercises } from "@/db/schema";
import { outboxOps, seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { deleteMessage, ExerciseFormScreen } from "./ExerciseFormScreen";
import { ExerciseList } from "./ExerciseList";
import { ExercisesScreen } from "./ExercisesScreen";
import { ExercisePickerSheet } from "./ExercisePickerSheet";
import { clearDraft, setDraft } from "@/features/plans/draftStore";
import { EMPTY_PLAN_DRAFT } from "@/domain/planDraft";
import { bodyPartOf } from "@/domain/muscles";
import { ExerciseFilterModal } from "./ExerciseFilterModal";
import { partFilters, togglePart } from "./MusclePickerModal";

jest.mock("react-native-keyboard-controller", () => jest.requireActual("react-native-keyboard-controller/jest"));
// FlashList is ESM-only and needs a native layout pass; a FlatList renders the same items.
jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true, usePreventRemove: jest.fn() }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
}));

/** Opens the form's main (or secondary) muscle picker, toggles the given muscle chips / body parts and closes it. */
async function pickMuscles(...ids: string[]) {
  await pickIn("main", ids);
}
/** `muscle-X` opens X's body part when needed, `part-X` opens the part and picks all of it (ADR 034). */
async function pickIn(role: "main" | "secondary", ids: string[]) {
  await fireEvent.press(screen.getByTestId(`exercise-${role}-add`));
  for (const id of ids) {
    const [kind, value] = id.split(/-(.+)/);
    const part = kind === "part" ? value : bodyPartOf(value);
    if (kind === "part" || !screen.queryByTestId(`exercise-${role}-${id}`)) await fireEvent.press(screen.getByTestId(`exercise-${role}-part-${part}`));
    await fireEvent.press(screen.getByTestId(kind === "part" ? `exercise-${role}-all-${part}` : `exercise-${role}-${id}`));
  }
  await fireEvent.press(screen.getByTestId(`exercise-${role}-done`));
}

function world(isAdmin = false) {
  const w = setupWorld({ isAdmin });
  mockWorld.ctx = w.ctx;
  mockRouter.back.mockClear();
  return w;
}

describe("ExerciseFormScreen (create)", () => {
  it("validates in the PWA order", async () => {
    const { db } = world();
    await renderThemed(<ExerciseFormScreen />);
    // Nothing filled in: nothing to save yet (#330).
    expect(screen.getByTestId("exercise-submit")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("exercise-more"));
    await pickIn("secondary", ["muscle-GLUTES"]);
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(screen.getByText("Wpisz nazwę ćwiczenia")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "  Przysiad  ");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(screen.getByText("Wybierz co najmniej jeden główny mięsień")).toBeOnTheScreen();
    // Secondary muscles alone are not enough.
    await pickIn("secondary", ["muscle-GLUTES"]);
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(screen.getByText("Wybierz co najmniej jeden główny mięsień")).toBeOnTheScreen();
    expect(listExercises(db)).toHaveLength(0);
  });
  it("keeps Save disabled until the form is filled and again after the change is undone (#330)", async () => {
    await renderThemed(<ExerciseFormScreen />);
    expect(screen.getByTestId("exercise-submit")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Przysiad");
    expect(screen.getByTestId("exercise-submit")).toBeEnabled();
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "  ");
    expect(screen.getByTestId("exercise-submit")).toBeDisabled();
  });
  it("a new exercise shows the name, main muscles and equipment; the rest waits under 'Więcej' (#483)", async () => {
    await renderThemed(<ExerciseFormScreen />);
    for (const id of ["exercise-name", "exercise-main-add", "exercise-equipment-CABLE"]) expect(screen.getByTestId(id)).toBeOnTheScreen();
    for (const id of ["exercise-secondary-add", "exercise-compound-hint", "exercise-description"]) expect(screen.queryByTestId(id)).toBeNull();
    await fireEvent.press(screen.getByTestId("exercise-more"));
    for (const id of ["exercise-secondary-add", "exercise-compound-hint", "exercise-description"]) expect(screen.getByTestId(id)).toBeOnTheScreen();
    expect(screen.queryByTestId("exercise-more")).toBeNull();
  });
  it("creates with trimmed fields, queues exercise.create and goes back", async () => {
    const { db } = world();
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "  Przysiad  ");
    await pickMuscles("muscle-QUADS");
    await fireEvent.press(screen.getByTestId("exercise-more"));
    await fireEvent.changeText(screen.getByTestId("exercise-description"), "  opis ");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    const [row] = listExercises(db);
    expect(row).toMatchObject({ name: "Przysiad", muscleGroups: ["QUADS"], description: "opis", creatorUserId: "u1" });
    expect(outboxOps(db).map((o) => o.type)).toEqual(["exercise.create"]);
    expect(mockRouter.back).toHaveBeenCalled();
  });
  it("'Główne' and 'Pomocnicze' blocks: a main pick leaves the secondary block, × removes; sends roles and kind (#304)", async () => {
    const { db } = world();
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Martwy ciąg");
    await fireEvent.press(screen.getByTestId("exercise-more"));
    await pickIn("secondary", ["muscle-LATS", "part-GLUTES", "muscle-SOLEUS"]);
    await pickMuscles("muscle-LATS");
    expect(screen.getByTestId("exercise-main-remove-LATS")).toHaveTextContent("Najszerszy grzbietu");
    expect(screen.queryByTestId("exercise-secondary-remove-LATS")).toBeNull();
    // The secondary picker does not offer the main muscles.
    await fireEvent.press(screen.getByTestId("exercise-secondary-add"));
    await fireEvent.press(screen.getByTestId("exercise-secondary-part-BACK"));
    expect(screen.queryByTestId("exercise-secondary-muscle-LATS")).toBeNull();
    expect(screen.getByTestId("exercise-secondary-muscle-TRAPS")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("exercise-secondary-done"));
    await fireEvent.press(screen.getByTestId("exercise-secondary-remove-SOLEUS"));
    expect(screen.getByTestId("exercise-compound-hint")).toHaveTextContent("Domyślny zakres: 6-8");
    await fireEvent.press(screen.getByTestId("exercise-compound-false"));
    expect(screen.getByTestId("exercise-compound-false").props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId("exercise-compound-hint")).toHaveTextContent("Domyślny zakres: 8-12");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(outboxOps(db)[0]).toMatchObject({
      type: "exercise.create",
      muscles: ["LATS", "GLUTES", "GLUTE_MEDIUS"],
      primaryMuscles: ["LATS"],
      compound: false,
    });
  });
  it("save sends the detailed muscles, the derived legacy groups and the equipment (ADR 029)", async () => {
    const { db } = world();
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Wznosy");
    await fireEvent.press(screen.getByTestId("exercise-equipment-CABLE"));
    await pickMuscles("muscle-UPPER_CHEST");
    await fireEvent.press(screen.getByTestId("exercise-more"));
    await pickIn("secondary", ["muscle-SIDE_DELTS"]);
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(outboxOps(db)[0]).toMatchObject({
      type: "exercise.create",
      muscles: ["UPPER_CHEST", "SIDE_DELTS"],
      primaryMuscles: ["UPPER_CHEST"],
      muscleGroups: ["CHEST", "SHOULDERS"],
      primaryMuscleGroups: ["CHEST"],
      equipment: "CABLE",
    });
  });
  it("adds the new exercise to the workout when opened from the picker", async () => {
    const { db, ctx } = world();
    const w = createWorkout(ctx);
    await renderThemed(<ExerciseFormScreen workoutId={w.id} />);
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Nowe");
    await pickMuscles("muscle-ABS");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(outboxOps(db).map((o) => o.type)).toEqual(["workout.create", "exercise.create", "item.add"]);
  });
  it("muscle picker: parts are chips, one part opens its muscles, 'Wszystkie mięśnie' picks the part (ADR 034)", async () => {
    world();
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.press(screen.getByTestId("exercise-main-add"));
    // Compact: only the parts show until one is tapped.
    expect(screen.queryByTestId("exercise-main-muscle-FRONT_DELTS")).toBeNull();
    await fireEvent.press(screen.getByTestId("exercise-main-part-SHOULDERS"));
    expect(screen.getByTestId("exercise-main-part-SHOULDERS").props.accessibilityState.expanded).toBe(true);
    await fireEvent.press(screen.getByTestId("exercise-main-all-SHOULDERS"));
    const on = (m: string) => screen.getByTestId(`exercise-main-muscle-${m}`).props.accessibilityState.selected;
    expect(["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"].map(on)).toEqual([true, true, true]);
    expect(screen.getByTestId("exercise-main-all-SHOULDERS").props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId("exercise-main-all-SHOULDERS")).toHaveTextContent("Wszystkie mięśnie: Barki");
    await fireEvent.press(screen.getByTestId("exercise-main-muscle-REAR_DELTS"));
    expect(screen.getByTestId("exercise-main-all-SHOULDERS").props.accessibilityState.checked).toBe("mixed");
    expect(screen.getByTestId("exercise-main-part-SHOULDERS")).toHaveTextContent("Barki · 2");
    // One part open at a time.
    await fireEvent.press(screen.getByTestId("exercise-main-part-CALVES"));
    expect(screen.queryByTestId("exercise-main-muscle-FRONT_DELTS")).toBeNull();
    expect(screen.getByTestId("exercise-main-muscle-SOLEUS")).toHaveTextContent("Płaszczkowaty");
    // A part with one muscle toggles it directly, without opening.
    await fireEvent.press(screen.getByTestId("exercise-main-part-NECK"));
    expect(screen.getByTestId("exercise-main-part-NECK").props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId("exercise-main-muscle-SOLEUS")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("exercise-main-clear"));
    expect(screen.getByTestId("exercise-main-part-NECK").props.accessibilityState.selected).toBe(false);
  });
  it("global switch is hidden for regular users", async () => {
    world(false);
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.press(screen.getByTestId("exercise-more"));
    expect(screen.queryByText("Globalne ćwiczenie")).toBeNull();
  });
  it("global switch is shown to admins and creates a built-in exercise", async () => {
    const { db } = world(true);
    await renderThemed(<ExerciseFormScreen />);
    await fireEvent.press(screen.getByTestId("exercise-more"));
    await fireEvent.press(screen.getByRole("switch"));
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Globalne");
    await pickMuscles("muscle-ABS");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(listExercises(db)[0]).toMatchObject({ name: "Globalne", creatorUserId: null });
  });
});

describe("ExerciseFormScreen (edit)", () => {
  it("is pre-filled, validates with the single PWA text and can clear the description", async () => {
    const { db, ctx } = world();
    seedExercise(db, "e1", "Moje", ctx.userId);
    db.update(exercises).set({ description: "stary", muscleGroups: ["CHEST", "ABS"] }).where(eq(exercises.id, "e1")).run();
    await renderThemed(<ExerciseFormScreen editId="e1" />);
    expect(screen.getByText("Edytuj ćwiczenie")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-name").props.value).toBe("Moje");
    expect(screen.getByTestId("exercise-description").props.value).toBe("stary");
    await fireEvent.changeText(screen.getByTestId("exercise-name"), " ");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(screen.getByText("Wypełnij nazwę i wybierz przynajmniej jedną grupę mięśniową")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Nowa nazwa");
    await fireEvent.changeText(screen.getByTestId("exercise-description"), "");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(getExercise(db, "e1")).toMatchObject({ name: "Nowa nazwa", description: null, muscleGroups: ["CHEST", "ABS"] });
    expect(mockRouter.back).toHaveBeenCalled();
  });
  it("is pre-filled with the detailed muscles and equipment and sends them on save", async () => {
    const { db, ctx } = world();
    seedExercise(db, "e1", "Wiosłowanie", ctx.userId);
    db.update(exercises)
      .set({ muscleGroups: ["LATS", "BICEPS"], muscles: ["LATS", "BICEPS"], primaryMuscles: ["LATS"], equipment: "MACHINE", compound: true })
      .where(eq(exercises.id, "e1"))
      .run();
    await renderThemed(<ExerciseFormScreen editId="e1" />);
    expect(screen.getByTestId("exercise-equipment-MACHINE").props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId("exercise-main-remove-LATS")).toBeOnTheScreen();
    // A generic BICEPS kept in a user row reads as the part's muscles (ADR 034).
    expect(screen.getByTestId("exercise-secondary-remove-BICEPS_LONG")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-secondary-remove-BRACHIALIS")).toBeOnTheScreen();
    expect(screen.getByTestId("exercise-compound-true").props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId("exercise-equipment-none"));
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(outboxOps(db).at(-1)).toMatchObject({
      type: "exercise.update",
      muscles: ["LATS", "BICEPS_LONG", "BICEPS_SHORT", "BRACHIALIS"],
      primaryMuscles: ["LATS"],
      muscleGroups: ["LATS", "BICEPS"],
      primaryMuscleGroups: ["LATS"],
      equipment: null,
      compound: true,
    });
  });
  it("shows the repository error for someone else's exercise", async () => {
    const { db } = world();
    seedExercise(db, "e2", "Cudze", "other");
    await renderThemed(<ExerciseFormScreen editId="e2" />);
    await fireEvent.changeText(screen.getByTestId("exercise-name"), "Cudze zmienione");
    await fireEvent.press(screen.getByTestId("exercise-submit"));
    expect(screen.getByTestId("exercise-error")).toBeOnTheScreen();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe("ExerciseFormScreen delete", () => {
  it("editing has 'Usuń ćwiczenie': confirm deletes it and goes back to the list", async () => {
    const { db, ctx } = world();
    seedExercise(db, "m", "Moje", ctx.userId);
    await renderThemed(<ExerciseFormScreen editId="m" />);
    await fireEvent.press(screen.getByTestId("exercise-delete"));
    await fireEvent.press(screen.getByText("Usuń"));
    expect(getExercise(db, "m")).toBeNull();
    expect(outboxOps(db).map((o) => o.type)).toEqual(["exercise.delete"]);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/exercises");
  });
  it("a new exercise has no delete button", async () => {
    world();
    await renderThemed(<ExerciseFormScreen />);
    expect(screen.queryByTestId("exercise-delete")).toBeNull();
  });
});

describe("ExerciseList", () => {
  it("manage mode: a tap on a card opens it, no edit/delete on the card; filters and search work", async () => {
    const { db, ctx } = world();
    seedExercise(db, "g", "Globalne", null);
    seedExercise(db, "m", "Moje własne ćw", ctx.userId);
    const onSelect = jest.fn();
    await renderThemed(<ExerciseList mode="manage" onSelect={onSelect} />);
    expect(screen.queryByTestId("exercise-edit-m")).toBeNull();
    expect(screen.queryByTestId("exercise-delete-m")).toBeNull();
    expect(screen.queryByText("Ze zdjęciem")).toBeNull(); // removed in #122
    await fireEvent.press(screen.getByTestId("exercise-m"));
    expect(onSelect).toHaveBeenCalledWith("m");
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-filter-mine"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    expect(screen.queryByTestId("exercise-g")).toBeNull();
    expect(screen.getByTestId("exercise-m")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-filter-mine"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    await fireEvent.changeText(screen.getByTestId("exercise-search"), "globaln");
    expect(screen.queryByTestId("exercise-m")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("exercise-search"), "zzzzzz");
    expect(screen.getByText("Nie znaleziono ćwiczeń")).toBeOnTheScreen();
  });
  it("select mode: tapping a card selects it", async () => {
    const { db } = world();
    seedExercise(db, "g", "Globalne", null);
    const onSelect = jest.fn();
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set()} onSelect={onSelect} />);
    await fireEvent.press(screen.getByTestId("exercise-g"));
    expect(onSelect).toHaveBeenCalledWith("g");
  });
  it("'Z ostatniego treningu': exercises of the last workout with their sets on top, skipping those in the workout; hidden while searching (#340)", async () => {
    const { db, ctx } = world();
    seedExercise(db, "a", "Arnoldki", null);
    seedExercise(db, "b", "Brzuszki", null);
    seedExercise(db, "c", "Czołganie", null);
    seedExercise(db, "d", "Dipy", null);
    db.update(exercises).set({ equipment: "BODYWEIGHT" }).where(eq(exercises.id, "d")).run();
    const w = createWorkout(ctx);
    const item = addItem(ctx, w.id, "c");
    for (let i = 0; i < 3; i++) addSet(ctx, item.id, { weight: 60, repetitions: 8 });
    addSet(ctx, addItem(ctx, w.id, "d").id, { weight: 0, repetitions: 12 });
    addSet(ctx, addItem(ctx, w.id, "b").id, { weight: 20, repetitions: 10 });
    completeWorkout(ctx, w.id, 100);
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set(["b"])} onSelect={jest.fn()} />);
    expect(screen.getByText(/^Z ostatniego treningu · (niedz|pon|wt|śr|czw|pt|sob)\. \d{2}\.\d{2}$/)).toBeOnTheScreen();
    expect(screen.getByText("60 kg × 8 × 3")).toBeOnTheScreen();
    expect(screen.getByText("12 powt.")).toBeOnTheScreen();
    expect(screen.queryByText("20 kg × 10")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("picker-search"), "arn");
    expect(screen.queryByText(/^Z ostatniego treningu/)).toBeNull();
    expect(screen.queryByText("60 kg × 8 × 3")).toBeNull();
  });
  it("last used on top, the rest A-Z; muscles behind one button (#170)", async () => {
    const { db, ctx } = world();
    seedExercise(db, "a", "Arnoldki", null);
    seedExercise(db, "b", "Brzuszki", null);
    seedExercise(db, "c", "Czołganie", null);
    db.update(exercises).set({ muscleGroups: ["ABS"] }).where(eq(exercises.id, "c")).run();
    const w = createWorkout(ctx);
    addSet(ctx, addItem(ctx, w.id, "c").id, { weight: 10, repetitions: 5 });
    completeWorkout(ctx, w.id, 100);
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set()} onSelect={jest.fn()} />);
    const order = () => screen.getAllByTestId(/^exercise-[abc]$/).map((n) => n.props.testID);
    expect(order()).toEqual(["exercise-c", "exercise-a", "exercise-b"]);
    // The one used exercise is also the last workout's, so it sits under "Z ostatniego treningu" (#340).
    expect(screen.getByText(/^Z ostatniego treningu · (niedz|pon|wt|śr|czw|pt|sob)\. \d{2}\.\d{2}$/)).toBeOnTheScreen();
    expect(screen.getByText("Pozostałe")).toBeOnTheScreen();
    expect(screen.queryByTestId("exercise-sort")).toBeNull();
    expect(screen.queryByTestId("exercise-filter-mine")).toBeNull();
    expect(screen.queryByTestId("exercise-group-part-ABS")).toBeNull();
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-group-part-ABS"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    expect(order()).toEqual(["exercise-c"]);
    // While a filter or a search is active only the ranked results show (#304).
    expect(screen.queryByText("Ostatnio używane")).toBeNull();
    expect(screen.getByTestId("exercise-chip-ABS")).toHaveTextContent("Brzuch");
    expect(screen.queryByTestId("exercise-group-part-ABS")).toBeNull();
  });
  it("'Wykonywane': only done exercises, last done first, one flat list; combines with a part filter (#304)", async () => {
    const { db, ctx } = world();
    seedExercise(db, "a", "Arnoldki", null);
    seedExercise(db, "b", "Brzuszki", null);
    seedExercise(db, "c", "Czołganie", null);
    db.update(exercises).set({ muscleGroups: ["ABS"] }).where(eq(exercises.id, "b")).run();
    for (const [id, date] of [["b", "2026-01-01T10:00:00.000Z"], ["c", "2026-02-01T10:00:00.000Z"]] as const) {
      const w = createWorkout(ctx, { workoutDate: date });
      addSet(ctx, addItem(ctx, w.id, id).id, { weight: 10, repetitions: 5 });
      completeWorkout(ctx, w.id, 100);
    }
    await renderThemed(<ExerciseList mode="manage" onSelect={jest.fn()} />);
    const order = () => screen.getAllByTestId(/^exercise-[abc]$/).map((n) => n.props.testID);
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-filter-done"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    expect(order()).toEqual(["exercise-c", "exercise-b"]);
    expect(screen.queryByText("Ostatnio używane")).toBeNull();
    expect(screen.queryByText("Pozostałe")).toBeNull();
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-group-part-ABS"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    expect(order()).toEqual(["exercise-b"]);
  });
  it("'Wykonywane' with nothing done shows its empty state; the picker has the chip too (#304)", async () => {
    const { db } = world();
    seedExercise(db, "a", "Arnoldki", null);
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set()} onSelect={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("exercise-filters"));
    await fireEvent.press(screen.getByTestId("exercise-filter-done"));
    await fireEvent.press(screen.getByTestId("exercise-group-done"));
    expect(screen.getByText("Tu pojawią się ćwiczenia z Twoich treningów.")).toBeOnTheScreen();
  });
  it("Ćwiczenia: one line with the part, the equipment, the last result and the record (ADR 078)", async () => {
    const { db, ctx } = world();
    seedExercise(db, "g", "Wyciąganie", null);
    seedExercise(db, "n", "Bez sprzętu", null);
    db.update(exercises)
      .set({ description: "Szeroki chwyt", equipment: "CABLE", muscleGroups: ["LATS", "BICEPS"], muscles: ["LATS", "MIDDLE_BACK", "BICEPS"], primaryMuscles: ["LATS", "MIDDLE_BACK"] })
      .where(eq(exercises.id, "g"))
      .run();
    for (const [date, weight] of [["2026-12-01T10:00:00.000Z", 60], ["2026-12-05T10:00:00.000Z", 50]] as const) {
      const w = createWorkout(ctx, { workoutDate: date });
      addSet(ctx, addItem(ctx, w.id, "g").id, { weight, repetitions: 8 });
      completeWorkout(ctx, w.id, 100);
    }
    await renderThemed(<ExerciseList mode="manage" onSelect={jest.fn()} />);
    // Main parts only: "Plecy" once, no secondary "Biceps", no detailed muscle names.
    expect(screen.getByTestId("exercise-about-g")).toHaveTextContent("Plecy · Wyciąg");
    expect(screen.getByLabelText("Wyciąganie, Plecy · Wyciąg, 50 kg × 8, rekord 60 kg")).toBeOnTheScreen();
    expect(screen.queryByText("Szeroki chwyt")).toBeNull();
  });
  it("Ćwiczenia: the photo is a button next to the row, not inside it", async () => {
    const { db } = world();
    seedExercise(db, "g", "Wyciąganie", null);
    db.update(exercises).set({ photos: [{ id: "p1", photoStage: "START", photoUrl: "/g.jpg" }] }).where(eq(exercises.id, "g")).run();
    const onSelect = jest.fn();
    await renderThemed(<ExerciseList mode="manage" onSelect={onSelect} />);
    expect(within(screen.getByTestId("exercise-g")).queryByTestId("item-photo")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-photo"));
    expect(onSelect).not.toHaveBeenCalled();
  });
  it("the picker keeps the card with the equipment badge and the part tags (#304)", async () => {
    const { db } = world();
    seedExercise(db, "g", "Wyciąganie", null);
    db.update(exercises)
      .set({ equipment: "CABLE", muscleGroups: ["LATS", "BICEPS"], muscles: ["LATS", "MIDDLE_BACK", "BICEPS"], primaryMuscles: ["LATS", "MIDDLE_BACK"] })
      .where(eq(exercises.id, "g"))
      .run();
    await renderThemed(<ExerciseList mode="select" onSelect={jest.fn()} />);
    expect(screen.getByTestId("exercise-equipment-g")).toHaveTextContent("Wyciąg");
    expect(screen.getByTestId("exercise-g")).toHaveTextContent(/^WyciąganieWyciąg(Ostatnio.*)?Plecy$/);
  });
  it("picking alternatives: other versions (same family), then exercises on the same main muscles, then the rest (#304)", async () => {
    const { db } = world();
    for (const [id, name] of [["a", "Wyciskanie sztangi"], ["b", "Ab wheel"], ["c", "Wyciskanie na maszynie"], ["d", "Wyciskanie hantli"]]) seedExercise(db, id!, name!, null);
    db.update(exercises).set({ familyId: "press" }).where(eq(exercises.id, "a")).run();
    db.update(exercises).set({ familyId: "press" }).where(eq(exercises.id, "c")).run();
    db.update(exercises).set({ muscleGroups: ["ABS"] }).where(eq(exercises.id, "b")).run();
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set(["a"])} familyOf="a" onSelect={jest.fn()} />);
    const order = () => screen.getAllByTestId(/^exercise-[abcd]$/).map((n) => n.props.testID);
    expect(order()).toEqual(["exercise-c", "exercise-d", "exercise-b"]);
    expect(screen.getByText("Inne wersje")).toBeOnTheScreen();
    expect(screen.getByText("Alternatywy")).toBeOnTheScreen();
    expect(screen.getByText("Pozostałe")).toBeOnTheScreen();
  });
  it("picker for a plan alternative is titled with that exercise (#304)", async () => {
    const { db } = world();
    seedExercise(db, "a", "Wyciskanie sztangi", null);
    setDraft("new", { ...EMPTY_PLAN_DRAFT, items: [{ exerciseId: "a", name: "Wyciskanie sztangi", muscleGroups: ["CHEST"] }] });
    await renderThemed(<ExercisePickerSheet planKey="new" alternativeFor="a" />);
    expect(screen.getByRole("header", { name: "Alternatywa dla: Wyciskanie sztangi" })).toBeOnTheScreen();
    expect(screen.queryByText("Wybierz ćwiczenie")).toBeNull();
    clearDraft();
    await renderThemed(<ExercisePickerSheet planKey="new" />);
    expect(screen.getByRole("header", { name: "Wybierz ćwiczenie" })).toBeOnTheScreen();
  });
  it("select mode hides added exercises and says so when nothing is left", async () => {
    const { db } = world();
    seedExercise(db, "g", "Globalne", null);
    await renderThemed(<ExerciseList mode="select" excludeIds={new Set(["g"])} onSelect={jest.fn()} />);
    expect(screen.queryByTestId("exercise-g")).toBeNull();
    expect(screen.getByText("Wszystkie ćwiczenia zostały już dodane")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("picker-search"), "zzz"); // an empty search is not "all added"
    expect(screen.getByText("Nie znaleziono ćwiczeń")).toBeOnTheScreen();
  });
});

describe("muscle filter", () => {
  it("narrows one of several picked parts in the second step (ADR 170)", async () => {
    let picked = ["UPPER_CHEST", "CHEST", "LOWER_CHEST", "FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"];
    const modal = () => <ExerciseFilterModal isOpen onClose={jest.fn()} picked={picked} onChange={(next) => void (picked = next)} toggles={[]} canClear onClear={jest.fn()} doneLabel="Pokaż" />;
    await renderThemed(modal());
    await fireEvent.press(screen.getByTestId("exercise-group-detail"));
    expect(screen.getByTestId("exercise-group-all-CHEST")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("exercise-group-muscle-FRONT_DELTS"));
    expect(picked).toEqual(["UPPER_CHEST", "CHEST", "LOWER_CHEST", "FRONT_DELTS"]);
  });

  it("one filter per body part: whole, one muscle or a count (ADR 170)", () => {
    const labels = (picked: string[]) => partFilters(picked).map((f) => f.label);
    expect(labels([])).toEqual([]);
    expect(labels(["REAR_DELTS", "FRONT_DELTS", "SIDE_DELTS", "NECK"])).toEqual(["Barki", "Kark"]);
    expect(labels(["FRONT_DELTS", "SOLEUS", "TIBIALIS"])).toEqual(["Barki: Przód barków", "Łydki · 2"]);
  });
  it("a body part toggles all its muscles", () => {
    expect(togglePart(["SOLEUS"], "CHEST")).toEqual(["UPPER_CHEST", "CHEST", "LOWER_CHEST", "SOLEUS"]);
    expect(togglePart(["CHEST"], "CHEST")).toEqual(["UPPER_CHEST", "CHEST", "LOWER_CHEST"]);
    expect(togglePart(["UPPER_CHEST", "CHEST", "LOWER_CHEST", "SOLEUS"], "CHEST")).toEqual(["SOLEUS"]);
    expect(togglePart([], "BICEPS")).toEqual(["BICEPS_LONG", "BICEPS_SHORT", "BRACHIALIS"]);
  });
});

describe("deleteMessage", () => {
  it("is the PWA text, plus the impact when there is any (D-10)", () => {
    expect(deleteMessage("X", { workouts: 0, plans: 0 })).toBe("Usunąć ćwiczenie „X”?");
    expect(deleteMessage("X", { workouts: 2, plans: 1 })).toContain("treningi: 2, plany: 1");
  });
});

describe("entry 'Ciężary na siłowniach' (#335; in Statystyki since #401)", () => {
  it("is gone from the Ćwiczenia list", async () => {
    const { db } = world();
    seedExercise(db, "e1", "Wyciskanie");
    await renderThemed(<ExercisesScreen />);
    expect(screen.queryByTestId("open-gym-weights")).toBeNull();
  });

  it("is not in the exercise picker", async () => {
    const { db } = world();
    seedExercise(db, "e1", "Wyciskanie");
    await renderThemed(<ExerciseList mode="select" />);
    expect(screen.queryByTestId("open-gym-weights")).toBeNull();
  });
});
