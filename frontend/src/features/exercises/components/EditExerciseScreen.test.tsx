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
      name: "Przysiad", muscles: ["QUADS"], primaryMuscles: ["QUADS"], equipment: null, compound: null, muscleGroups: ["QUADS"], primaryMuscleGroups: ["QUADS"], description: "",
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

  it("main and helper muscles are two chip blocks; a muscle made main leaves the helpers (#304)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const deadlift = { ...exercise, muscleGroups: ["LATS", "GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["LATS"] } as unknown as Exercise;
    render(<EditExerciseScreen exercise={deadlift} onBack={vi.fn()} onUpdate={onUpdate} />);
    const block = (name: string) => screen.getByRole("group", { name }).textContent;
    expect(block("Główne mięśnie")).toBe("Główne mięśnieNajszerszy grzbietu×+ Dodaj");
    expect(block("Pomocnicze mięśnie")).toContain("Pośladek wielki×Dwugłowy uda (tył uda)×");
    expect(screen.queryByRole("button", { name: "Główna" })).toBeNull();
    // Main picker: the glutes become main, so they leave the helpers.
    fireEvent.click(screen.getByRole("button", { name: "Dodaj: Główne mięśnie" }));
    fireEvent.click(screen.getByRole("button", { name: "Pośladki" }));
    fireEvent.click(screen.getByRole("button", { name: "Pośladek wielki" }));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(block("Pomocnicze mięśnie")).toBe("Pomocnicze mięśnieDwugłowy uda (tył uda)×+ Dodaj");
    // Helper picker: the main muscles are shown but cannot be picked.
    fireEvent.click(screen.getByRole("button", { name: "Dodaj: Pomocnicze mięśnie" }));
    fireEvent.click(screen.getByRole("button", { name: "Pośladki" }));
    expect((screen.getByRole("button", { name: "Pośladek wielki" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń: Najszerszy grzbietu" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1]).toMatchObject({ muscles: ["GLUTES", "HAMSTRINGS"], primaryMuscles: ["GLUTES"], primaryMuscleGroups: ["GLUTES"] });
  });

  it("'Rodzaj ruchu' prefills from the exercise, shows its default range and is sent (ADR 030)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={{ ...exercise, compound: false } as Exercise} onBack={vi.fn()} onUpdate={onUpdate} />);
    expect(screen.getByRole("button", { name: "Izolowane" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("exercise-kind-hint").textContent).toBe("Domyślny zakres: 8–12");
    fireEvent.click(screen.getByRole("button", { name: "Wielostawowe" }));
    expect(screen.getByTestId("exercise-kind-hint").textContent).toBe("Domyślny zakres: 6–8");
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1].compound).toBe(true);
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
    fireEvent.change(screen.getByDisplayValue(exercise.name), { target: { value: "Inna nazwa" } });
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
    fireEvent.click(screen.getByRole("button", { name: "Dodaj: Pomocnicze mięśnie" }));
    // "Wszystkie mięśnie" picks all of a body part's muscles.
    fireEvent.click(screen.getByRole("button", { name: "Plecy" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Wszystkie mięśnie: Plecy" }));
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

  it("'Nie podano' sends no equipment; no main muscle is refused", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={press} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Nie podano" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń: Górna klatka" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń: Przód barków" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    expect(await screen.findByText("Wybierz co najmniej jeden główny mięsień")).toBeTruthy();
    expect(onUpdate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj: Główne mięśnie" }));
    fireEvent.click(screen.getByRole("button", { name: "Biceps" }));
    fireEvent.click(screen.getByRole("button", { name: "Ramienny" }));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1]).toMatchObject({ muscles: ["BRACHIALIS"], primaryMuscles: ["BRACHIALIS"], equipment: null, muscleGroups: ["BICEPS"] });
  });
});

describe("EditExerciseScreen unsaved changes (#330)", () => {
  it("keeps Save disabled until something changes and again after the change is undone", () => {
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={vi.fn()} />);
    const save = screen.getByText("Zapisz zmiany").closest("button") as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByDisplayValue("Przysiad"), { target: { value: "Przysiad bułgarski" } });
    expect(save.disabled).toBe(false);
    fireEvent.change(screen.getByDisplayValue("Przysiad bułgarski"), { target: { value: "Przysiad" } });
    expect(save.disabled).toBe(true);
  });
});
