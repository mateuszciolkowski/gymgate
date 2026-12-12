// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditExerciseScreen } from "./EditExerciseScreen";
import type { Exercise } from "@/types";

const exercise = { id: "e1", name: "Przysiad", muscleGroups: ["QUADS"], description: "Stary opis" } as unknown as Exercise;

describe("EditExerciseScreen", () => {
  it("sends an emptied description as an empty string so it is cleared (D-23)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.change(screen.getByPlaceholderText("Dodaj opis ćwiczenia..."), { target: { value: "   " } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate).toHaveBeenCalledWith("e1", { name: "Przysiad", muscleGroups: ["QUADS"], primaryMuscleGroups: ["QUADS"], description: "" });
  });

  it("sends a changed description trimmed", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<EditExerciseScreen exercise={exercise} onBack={vi.fn()} onUpdate={onUpdate} />);
    fireEvent.change(screen.getByPlaceholderText("Dodaj opis ćwiczenia..."), { target: { value: " Nowy " } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1].description).toBe("Nowy");
  });

  it("marks several primary groups and sends them (ADR 017)", async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const deadlift = { ...exercise, muscleGroups: ["BACK", "GLUTES", "HAMSTRINGS"], primaryMuscleGroups: ["BACK"] } as unknown as Exercise;
    render(<EditExerciseScreen exercise={deadlift} onBack={vi.fn()} onUpdate={onUpdate} />);
    const toggles = screen.getAllByRole("button", { name: "Wiodąca" });
    expect(toggles.map((t) => t.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    fireEvent.click(toggles[1]);
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][1].primaryMuscleGroups).toEqual(["BACK", "GLUTES"]);
  });
});
