// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AddExerciseScreen } from "./AddExerciseScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", isAdmin: true } }) }));

const pickMain = () => {
  fireEvent.click(screen.getByRole("button", { name: "Dodaj: Główne mięśnie" }));
  fireEvent.click(screen.getByRole("button", { name: "Biceps" }));
  fireEvent.click(screen.getByRole("button", { name: "Ramienny" }));
  fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
};

describe("AddExerciseScreen (#483)", () => {
  it("asks for the name, main muscles and equipment; the rest waits under 'Więcej'", () => {
    render(<AddExerciseScreen onBack={vi.fn()} onAddExercise={vi.fn()} />);
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Główne mięśnie", "Sprzęt"]);
    expect(screen.queryByPlaceholderText("Dodaj opis ćwiczenia...")).toBeNull();
    expect(screen.queryByText("Globalne ćwiczenie")).toBeNull();
    fireEvent.click(screen.getByText("Więcej"));
    expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Główne mięśnie", "Sprzęt", "Pomocnicze mięśnie", "Rodzaj ruchu"]);
    expect(screen.getByPlaceholderText("Dodaj opis ćwiczenia...")).toBeTruthy();
    expect(screen.getByText("Globalne ćwiczenie")).toBeTruthy();
    expect(screen.queryByText("Więcej")).toBeNull();
  });

  it("saves the same data without opening 'Więcej'", async () => {
    const onAddExercise = vi.fn().mockResolvedValue(undefined);
    render(<AddExerciseScreen onBack={vi.fn()} onAddExercise={onAddExercise} />);
    fireEvent.change(screen.getByPlaceholderText("np. Wyciskanie sztangi"), { target: { value: " Uginanie " } });
    pickMain();
    fireEvent.click(screen.getByText("Dodaj ćwiczenie"));
    await waitFor(() => expect(onAddExercise).toHaveBeenCalledOnce());
    expect(onAddExercise.mock.calls[0][0]).toEqual({
      name: "Uginanie", muscles: ["BRACHIALIS"], primaryMuscles: ["BRACHIALIS"], muscleGroups: ["BICEPS"], primaryMuscleGroups: ["BICEPS"],
      equipment: null, compound: null, description: undefined, isGlobal: false,
    });
  });
});
