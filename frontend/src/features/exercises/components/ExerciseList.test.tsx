// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ExerciseList } from "./ExerciseList";

const ex = (id: string, name: string, muscleGroups: string[], creator?: { id: string }) => ({ id, name, muscleGroups, photos: [], creator });
const used = (exerciseId: string, lastWorkoutDate: string) => ({ exerciseId, lastWorkoutDate, lastWeight: "50", lastReps: 8, maxWeight: "60", maxWeightReps: 5 });
vi.mock("@/contexts/data", () => ({
  useData: () => ({
    exercises: [ex("bench", "Wyciskanie", ["CHEST"]), ex("curl", "Uginanie", ["BICEPS"], { id: "me" }), { ...ex("fly", "Rozpiętki", ["CHEST"]), photos: [{ id: "p1", photoStage: "START", photoUrl: "fly.jpg" }] }],
    stats: [used("curl", "2026-12-01T10:00:00.000Z"), used("bench", "2026-12-05T10:00:00.000Z")],
    isLoading: false,
  }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" } }) }));

afterEach(cleanup);
const headings = () => screen.getAllByRole("heading").map((h) => h.textContent);

describe("ExerciseList filters", () => {
  it("last used on top, the rest A-Z; no sorting and no 'Wykonywane' (#170)", () => {
    render(<ExerciseList mode="select" />);
    expect(headings()).toEqual(["Ostatnio używane", "Wyciskanie", "Uginanie", "Pozostałe", "Rozpiętki"]);
    for (const gone of ["A → Z", "Wykonywane", "Moje własne", "Ze zdjęciem"]) expect(screen.queryByText(gone)).toBeNull();
  });

  it("muscle groups are behind one button; picking one filters and names it", () => {
    render(<ExerciseList mode="select" />);
    expect(screen.queryByRole("button", { name: "Klatka piersiowa" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Partia" }));
    fireEvent.click(screen.getByRole("button", { name: "Klatka piersiowa" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(headings()).toEqual(["Ostatnio używane", "Wyciskanie", "Pozostałe", "Rozpiętki"]);
    fireEvent.click(screen.getByRole("button", { name: "Partia: Klatka piersiowa" }));
    fireEvent.click(screen.getByRole("button", { name: "Wszystkie" }));
    expect(screen.getByText("Uginanie")).toBeTruthy();
  });

  it("says 'all added' only when no filter empties the list", () => {
    render(<ExerciseList mode="select" excludeExerciseIds={["bench", "curl", "fly"]} />);
    expect(screen.getByText("Wszystkie ćwiczenia zostały już dodane")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia..."), { target: { value: "zzz" } });
    expect(screen.getByText("Nie znaleziono ćwiczeń")).toBeTruthy();
  });

  it("manage mode keeps 'Moje własne'", () => {
    render(<ExerciseList mode="manage" />);
    fireEvent.click(screen.getByText("Moje własne"));
    expect(headings()).toEqual(["Ostatnio używane", "Uginanie"]);
  });

  it("search matches the Polish muscle group label, not only the enum value (#191)", () => {
    render(<ExerciseList mode="manage" />);
    const input = screen.getByPlaceholderText("Szukaj ćwiczenia...");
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
    render(<ExerciseList mode="manage" onSelectExercise={onSelect} />);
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
    fireEvent.change(screen.getByPlaceholderText("Szukaj ćwiczenia..."), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść wyszukiwanie" }));
    expect((screen.getByPlaceholderText("Szukaj ćwiczenia...") as HTMLInputElement).value).toBe("");
  });
});
