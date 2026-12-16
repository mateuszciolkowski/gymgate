// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditExerciseScreen } from "./EditExerciseScreen";
import { exerciseDeleteImpact } from "../exerciseDelete";
import type { Exercise } from "@/types";

const exercise = { id: "e1", name: "Przysiad", muscleGroups: ["QUADS"], description: "Stary opis" } as unknown as Exercise;

describe("EditExerciseScreen", () => {
  it("sends an emptied description as an empty string so it is cleared (D-23)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.change(screen.getByPlaceholderText("Dodaj opis ćwiczenia..."), { target: { value: "   " } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate).toHaveBeenCalledWith("e1", {
      name: "Przysiad", muscles: ["QUADS"], primaryMuscles: ["QUADS"], equipment: null, muscleGroups: ["QUADS"], primaryMuscleGroups: ["QUADS"], description: "",
    });
  });

  it("sends a changed description trimmed", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.change(screen.getByPlaceholderText("Dodaj opis ćwiczenia..."), { target: { value: " Nowy " } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1].description).toBe("Nowy");
  });

  it("sets each muscle as main or secondary and sends the main ones (ADR 017)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const deadlift = { ...exercise, muscleGroups: ["LATS", "GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["LATS"] } as unknown as Exercise;
    render(<EditExerciseScreen exercise={deadlift} onBack={vi.fn()} onUpdate={onUpdate} />);
    const main = screen.getAllByRole("button", { name: "Główna" });
    const secondary = screen.getAllByRole("button", { name: "Dodatkowa" });
    expect(main.map((t) => t.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    // The only main group cannot become secondary.
    expect((secondary[0] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(main[1]);
    expect((secondary[0] as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(secondary[0]);
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1].primaryMuscleGroups).toEqual(["GLUTES"]);
  });

  it("'Usuń ćwiczenie' asks first, then deletes", async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByText("Usuń ćwiczenie"));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Usuń"));
    await waitFor(() => expect(onDelete).toHaveBeenCalledOnce());
  });

  it("the delete confirm says how many workouts and plans lose the exercise (D-10)", () => {
    const impact = exerciseDeleteImpact(
      "e1",
      [{ items: [{ exerciseId: "e1" }, { exerciseId: "e1" }] }, { items: [{ exerciseId: "x" }] }, { items: [{ exerciseId: "e1" }] }],
      [{ items: [{ exerciseId: "e1" }] }],
    );
    expect(impact).toEqual({ workouts: 2, plans: 1 });
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} deleteImpact={impact} />);
    fireEvent.click(screen.getByText("Usuń ćwiczenie"));
    expect(screen.getByText(/Zniknie też z historii: treningi: 2, plany: 1\./)).toBeTruthy();
  });

  it("a failed save keeps the form open with the server's text", async () => {
    const onBack = vi.fn();
    const onUpdate = vi.fn().mockRejectedValue(new Error("Możesz edytować tylko własne ćwiczenia"));
    render(<EditExerciseScreen exercise={exercise} onBack={onBack} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    expect(await screen.findByText("Możesz edytować tylko własne ćwiczenia")).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });
});

describe("EditExerciseScreen muscles and equipment (ADR 029)", () => {
  const press = { ...exercise, name: "Wyciskanie", muscleGroups: ["CHEST"], muscles: ["UPPER_CHEST", "FRONT_DELTS"], primaryMuscles: ["UPPER_CHEST"], equipment: "FREE_WEIGHT" } as unknown as Exercise;

  it("prefills the detailed muscles and equipment, and saves them with the derived legacy groups", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={press} onBack={vi.fn()} onUpdate={onUpdate} />);
    expect(screen.getByRole("button", { name: "Wolny ciężar" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Maszyna" }));
    fireEvent.click(screen.getByRole("button", { name: "Zmień mięśnie" }));
    // A body part picks all of its muscles.
    fireEvent.click(screen.getByRole("checkbox", { name: "Plecy" }));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1]).toMatchObject({
      muscles: ["UPPER_CHEST", "FRONT_DELTS", "LATS", "MIDDLE_BACK", "TRAPS", "LOWER_BACK"],
      primaryMuscles: ["UPPER_CHEST"],
      equipment: "MACHINE",
      muscleGroups: ["CHEST", "SHOULDERS", "LATS", "MIDDLE_BACK", "TRAPS", "LOWER_BACK"],
      primaryMuscleGroups: ["CHEST"],
    });
  });

  it("'Nie podano' sends no equipment; no muscle keeps the old message", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={press} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Nie podano" }));
    fireEvent.click(screen.getByRole("button", { name: "Zmień mięśnie" }));
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść" }));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    expect(await screen.findByText("Wypełnij nazwę i wybierz przynajmniej jedną grupę mięśniową")).toBeTruthy();
    expect(onUpdate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "+ Wybierz mięśnie" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Biceps" }));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1]).toMatchObject({ muscles: ["BICEPS"], primaryMuscles: ["BICEPS"], equipment: null, muscleGroups: ["BICEPS"] });
  });
});
