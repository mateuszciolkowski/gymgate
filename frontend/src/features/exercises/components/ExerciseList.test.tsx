// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { KeptStateContext } from "@/hooks/useKeptState";
import { ExerciseList } from "./ExerciseList";

const ex = (id: string, name: string, muscleGroups: string[], creator?: { id: string }) => ({ id, name, muscleGroups, photos: [], creator });
// Extra rows a single test adds (family versions, #304); emptied after each test.
const extra = vi.hoisted(() => [] as Array<Record<string, unknown>>);
// Workouts the data context returns (#340); emptied after each test.
const workouts = vi.hoisted(() => [] as Array<Record<string, unknown>>);
const used = (exerciseId: string, lastWorkoutDate: string) => ({ exerciseId, lastWorkoutDate, lastWeight: "50", lastReps: 8, maxWeight: "60", maxWeightReps: 5 });
vi.mock("@/contexts/data", () => ({
  useData: () => ({
    exercises: [ex("bench", "Wyciskanie", ["CHEST"]), ex("curl", "Uginanie", ["BICEPS"], { id: "me" }), { ...ex("fly", "Rozpiętki", ["CHEST"]), photos: [{ id: "p1", photoStage: "START", photoUrl: "fly.jpg" }] }, ...extra],
    stats: [used("curl", "2026-12-01T10:00:00.000Z"), used("bench", "2026-12-05T10:00:00.000Z")],
    workouts,
    isLoading: false,
  }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" } }) }));

afterEach(() => {
  cleanup();
  extra.length = 0;
  workouts.length = 0;
});
const lastWorkout = (items: Array<[string, Array<[string, number]>]>) =>
  workouts.push({
    id: "w1", status: "COMPLETED", workoutDate: "2026-12-06T10:00:00.000Z",
    items: items.map(([exerciseId, sets], i) => ({ exerciseId, orderInWorkout: i + 1, sets: sets.map(([weight, repetitions], n) => ({ setNumber: n + 1, weight, repetitions })) })),
  });
const headings = () => screen.getAllByRole("heading").map((h) => h.textContent);

/** Opens the window with all filters. */
const filters = () => fireEvent.click(screen.getByRole("button", { name: /^Filtruj/ }));
const closeFilters = () => fireEvent.click(screen.getByRole("button", { name: /^Pokaż \d/ }));

describe("ExerciseList filters", () => {
  it("last used on top, the rest A-Z; no sorting (#170)", () => {
    render(<ExerciseList mode="select" />);
    expect(headings()).toEqual(["Ostatnio używane", "Wyciskanie", "Uginanie", "Pozostałe", "Rozpiętki"]);
    for (const gone of ["A → Z", "Moje własne", "Ze zdjęciem"]) expect(screen.queryByText(gone)).toBeNull();
  });

  it("'Wykonywane' shows only done exercises, last done first, combined with a part (#304)", () => {
    extra.push(ex("row", "Wiosłowanie", ["BACK"]));
    render(<ExerciseList mode="select" />);
    filters();
    const chip = screen.getByRole("button", { name: "Wykonywane" });
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    closeFilters();
    expect(headings()).toEqual(["Wyciskanie", "Uginanie"]);
    filters();
    fireEvent.click(screen.getByRole("button", { name: "Biceps" }));
    closeFilters();
    expect(headings()).toEqual(["Uginanie"]);
  });

  it("the tab keeps its filters and search after an exercise was open; a picker starts clean", () => {
    const store = new Map<string, unknown>();
    const open = (mode: "manage" | "select") =>
      render(<KeptStateContext.Provider value={store}><ExerciseList mode={mode} /></KeptStateContext.Provider>);
    const first = open("manage");
    filters();
    fireEvent.click(screen.getByRole("button", { name: "Moje własne" }));
    fireEvent.click(screen.getByRole("button", { name: "Wykonywane" }));
    closeFilters();
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "ugin" } });
    first.unmount();
    const again = open("manage");
    expect(headings()).toEqual(["Uginanie"]);
    expect(screen.getByRole("button", { name: "Filtruj, ustawione: 2" })).toBeTruthy();
    expect((screen.getByPlaceholderText("Szukaj ćwiczenia…") as HTMLInputElement).value).toBe("ugin");
    again.unmount();
    open("select");
    expect(headings()).toHaveLength(5);
  });

  it("'Wykonywane' with 'Moje własne'; empty state when nothing done (#304)", () => {
    render(<ExerciseList mode="manage" />);
    filters();
    fireEvent.click(screen.getByRole("button", { name: "Moje własne" }));
    fireEvent.click(screen.getByRole("button", { name: "Wykonywane" }));
    closeFilters();
    expect(headings()).toEqual(["Uginanie"]);
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "zzz" } });
    expect(screen.getByText("Nie znaleziono ćwiczeń")).toBeTruthy();
  });

  it("one tap picks a part, its muscles only narrow it, and the button counts the filters (ADR 170)", () => {
    render(<ExerciseList mode="select" />);
    expect(screen.queryByRole("button", { name: "Klatka" })).toBeNull();
    filters();
    expect(screen.queryByRole("button", { name: "Górna klatka" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Klatka" }));
    expect(screen.getByRole("button", { name: "Klatka" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Pokaż 2 ćwiczenia" })).toBeTruthy();
    closeFilters();
    expect(screen.queryByRole("dialog")).toBeNull();
    // While filtering only the ranked results show, without "Ostatnio używane" (#304).
    expect(headings()).toEqual(["Rozpiętki", "Wyciskanie"]);
    expect(screen.getByRole("button", { name: "Usuń filtr: Klatka" })).toBeTruthy();
    // Every picked part is in the second step; the first muscle leaves only itself, the next one is added.
    fireEvent.click(screen.getByRole("button", { name: "Filtruj, ustawione: 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Biceps" }));
    fireEvent.click(screen.getByTestId("filter-muscles"));
    const part = (name: string) => within(screen.getByRole("group", { name }));
    const on = (b: HTMLElement) => b.getAttribute("aria-pressed");
    expect(on(part("Klatka").getByRole("button", { name: "Wszystkie" }))).toBe("true");
    fireEvent.click(part("Biceps").getByRole("button", { name: "Ramienny" }));
    expect(on(part("Biceps").getByRole("button", { name: "Wszystkie" }))).toBe("false");
    // Taking the last one away brings the whole part back.
    fireEvent.click(part("Biceps").getByRole("button", { name: "Ramienny" }));
    expect(on(part("Biceps").getByRole("button", { name: "Wszystkie" }))).toBe("true");
    fireEvent.click(part("Biceps").getByRole("button", { name: "Dwugłowy, głowa krótka" }));
    fireEvent.click(part("Biceps").getByRole("button", { name: "Ramienny" }));
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(screen.getByTestId("filter-muscles").textContent).toBe("Dokładne mięśnieBiceps · 2");
    fireEvent.click(screen.getByRole("button", { name: "Klatka" }));
    closeFilters();
    // A fine muscle finds an exercise saved with the generic part (legacy expansion, ADR 034).
    expect(headings()).toEqual(["Uginanie"]);
    fireEvent.click(screen.getByRole("button", { name: "Usuń filtr: Biceps · 2" }));
    expect(screen.getByRole("button", { name: "Filtruj" })).toBeTruthy();
  });

  it("a tap on the body picks the muscles of that place, a second one drops them (ADR 170)", () => {
    render(<ExerciseList mode="select" />);
    filters();
    const quads = () => screen.getByTestId("filter-body").querySelector('[data-part="quadriceps"]')!;
    fireEvent.click(quads());
    expect(screen.getByTestId("filter-muscles").textContent).toContain("Nogi: Czworogłowy uda (przód uda)");
    expect(quads().getAttribute("fill")).toBe("var(--gg-a1)");
    fireEvent.click(quads());
    expect(screen.getByRole("button", { name: "Nogi" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("Ćwiczenia: one line with the part, the equipment, the last result and the record (ADR 078)", () => {
    extra.push({ ...ex("press", "Hip thrust", ["GLUTES", "HAMSTRINGS"]), muscles: ["GLUTES", "HAMSTRINGS"], primaryMuscles: ["GLUTES"], equipment: "MACHINE", description: "Mocne pośladki" });
    render(<ExerciseList mode="manage" />);
    expect(screen.getByRole("heading", { name: "Hip thrust" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hip thrust", description: "Pośladki · Maszyna" })).toBeTruthy();
    expect(screen.queryByText("Mocne pośladki")).toBeNull();
    expect(screen.getByRole("button", { name: "Wyciskanie", description: /^Klatka 50 kg × 8 ?rekord 60 kg$/ })).toBeTruthy();
  });

  it("Ćwiczenia: no button inside another button", () => {
    const { container } = render(<ExerciseList mode="manage" />);
    expect(container.querySelector("button button, [role=button] button")).toBeNull();
  });

  it("the picker keeps the card with the equipment and the part tags (#304)", () => {
    extra.push({ ...ex("press", "Hip thrust", ["GLUTES", "HAMSTRINGS"]), muscles: ["GLUTES", "HAMSTRINGS"], primaryMuscles: ["GLUTES"], equipment: "MACHINE" });
    render(<ExerciseList mode="select" />);
    const card = screen.getByRole("button", { name: "Hip thrust" });
    expect(card.textContent).toContain("Hip thrustMaszynaPośladki");
    expect(card.textContent).not.toContain("Nogi");
  });

  it("search hides 'Ostatnio używane' and shows only the ranked results (#304)", () => {
    render(<ExerciseList mode="select" />);
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "i" } });
    expect(headings()).toEqual(["Rozpiętki", "Uginanie", "Wyciskanie"]);
  });

  it("picking an alternative lists the other versions, then exercises on the same main muscles (#304)", () => {
    extra.push(
      { ...ex("press", "Wyciskanie na maszynie", ["CHEST"]), familyId: "bench-press", equipment: "MACHINE" },
      { ...ex("bench2", "Wyciskanie hantli", ["CHEST"]), familyId: "bench-press" },
      { ...ex("own", "Cudze wyciskanie", ["CHEST"], { id: "other-user" }), familyId: "bench-press" },
    );
    const bench = { ...ex("base", "Wyciskanie sztangi", ["CHEST"]), familyId: "bench-press" };
    extra.push(bench);
    render(<ExerciseList mode="select" familyOf="base" excludeExerciseIds={["base"]} />);
    expect(headings()).toEqual(["Inne wersje", "Wyciskanie hantli", "Wyciskanie na maszynie", "Alternatywy", "Rozpiętki", "Wyciskanie", "Ostatnio używane", "Uginanie"]);
    expect(screen.queryByText("Cudze wyciskanie")).toBeNull();
    expect(headings().filter((h) => h === "Wyciskanie hantli")).toHaveLength(1);
  });

  it("lists alternatives most similar first, not A-Z, like the app", () => {
    extra.push(
      { ...ex("smith", "Przysiad bułgarski na maszynie Smitha", ["QUADS", "GLUTES"]), muscles: ["QUADS", "GLUTES", "HAMSTRINGS"], primaryMuscles: ["QUADS", "GLUTES"] },
      { ...ex("sumo", "Martwy ciąg sumo", ["GLUTES", "QUADS", "LOWER_BACK"]), muscles: ["GLUTES", "QUADS", "LOWER_BACK", "TRAPS"], primaryMuscles: ["GLUTES", "QUADS", "LOWER_BACK"] },
      { ...ex("lunge", "Wykroki z hantlami", ["QUADS", "GLUTES"]), muscles: ["QUADS", "GLUTES", "HAMSTRINGS"], primaryMuscles: ["QUADS", "GLUTES"] },
    );
    render(<ExerciseList mode="select" familyOf="smith" excludeExerciseIds={["smith"]} />);
    const h = headings();
    expect(h.slice(h.indexOf("Alternatywy") + 1, h.indexOf("Alternatywy") + 3)).toEqual(["Wykroki z hantlami", "Martwy ciąg sumo"]);
  });

  it("says 'all added' only when no filter empties the list", () => {
    render(<ExerciseList mode="select" excludeExerciseIds={["bench", "curl", "fly"]} />);
    expect(screen.getByText("Wszystkie ćwiczenia zostały już dodane")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "zzz" } });
    expect(screen.getByText("Nie znaleziono ćwiczeń")).toBeTruthy();
  });

  it("manage mode keeps 'Moje własne'", () => {
    render(<ExerciseList mode="manage" />);
    filters();
    fireEvent.click(screen.getByText("Moje własne"));
    closeFilters();
    expect(headings()).toEqual(["Ostatnio używane", "Uginanie"]);
  });

  it("search matches the Polish muscle group label, not only the enum value (#191)", () => {
    render(<ExerciseList mode="manage" />);
    const input = screen.getByPlaceholderText("Szukaj ćwiczenia…");
    fireEvent.change(input, { target: { value: "klatka" } });
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
    fireEvent.change(input, { target: { value: "plecy" } });
    expect(screen.queryByText("Wyciskanie")).toBeNull();
  });

  it("manage mode: a tap on a card opens it; no edit or delete on the card", () => {
    const onSelect = vi.fn();
    render(<ExerciseList mode="manage" onSelectExercise={onSelect} />);
    expect(screen.queryByTitle("Edytuj")).toBeNull();
    expect(screen.queryByTitle("Usuń")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Wyciskanie" })[0]);
    expect(onSelect).toHaveBeenCalledWith("bench");
  });

  it("keyboard: Enter and Space open the card, but not keys from its photo button or photo modal", () => {
    const onSelect = vi.fn();
    render(<ExerciseList mode="select" onSelectExercise={onSelect} />);
    const card = screen.getAllByRole("button", { name: "Rozpiętki" })[0];
    const photo = screen.getByTitle("Pokaż zdjęcie");
    fireEvent.keyDown(photo, { key: "Enter" });
    fireEvent.click(photo);
    const modal = screen.getByRole("dialog");
    fireEvent.keyDown(modal, { key: "Enter" });
    fireEvent.click(modal);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(card, { key: " " });
    fireEvent.keyDown(card, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("the search clear button is named", () => {
    render(<ExerciseList mode="manage" />);
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść wyszukiwanie" }));
    expect((screen.getByPlaceholderText("Szukaj ćwiczenia…") as HTMLInputElement).value).toBe("");
  });

  it("'Z ostatniego treningu': exercises of the last workout with their sets on top; hidden when searching (#340)", () => {
    lastWorkout([["curl", [["20", 10], ["20", 10], ["20", 10]]], ["fly", [["15", 12]]]]);
    render(<ExerciseList mode="select" />);
    expect(headings()).toEqual(["Z ostatniego treningu · niedz. 06.12", "Uginanie", "Rozpiętki", "Ostatnio używane", "Wyciskanie"]);
    expect(screen.getByText("20 kg × 10 × 3")).toBeTruthy();
    // The header already says where the sets come from, so the lines do not repeat "Ostatnio:".
    expect(screen.getByText("20 kg × 10 × 3").parentElement?.textContent).toBe("20 kg × 10 × 3");
    expect(screen.getByText("15 kg × 12")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia…"), { target: { value: "wyc" } });
    expect(headings()).toEqual(["Wyciskanie"]);
  });

  it("'Z ostatniego treningu' skips exercises already in the workout, shows a bodyweight load and is absent in the manage list (#340)", () => {
    extra.push({ ...ex("dip", "Dipy", ["TRICEPS"]), equipment: "BODYWEIGHT" });
    lastWorkout([["dip", [["0", 12], ["0", 12]]], ["curl", [["20", 10]]]]);
    const { unmount } = render(<ExerciseList mode="select" excludeExerciseIds={["curl"]} />);
    expect(screen.getByText("12 powt. × 2")).toBeTruthy();
    expect(screen.queryByText("20 kg × 10")).toBeNull();
    unmount();
    render(<ExerciseList mode="manage" />);
    expect(screen.queryByText("12 powt. × 2")).toBeNull();
  });
});
