// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ExerciseHistoryModal } from "./ExerciseHistoryModal";

const session = (id: string, day: number, gymId: string, weight: string) => ({
  id, status: "COMPLETED", workoutDate: `2026-12-${day}T10:00:00.000Z`, createdAt: `2026-12-${day}T10:00:00.000Z`, gymId,
  items: [{ id: `i${id}`, exerciseId: "e1", orderInWorkout: 1, exercise: { id: "e1", name: "Prostowanie nóg", muscleGroups: [] }, sets: [{ id: `s${id}`, setNumber: 1, weight, repetitions: 10 }] }],
});
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { defaultGymId: "g1" } }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: [session("a", 10, "g1", "50"), session("b", 15, "g2", "70")], exercises: [{ id: "e1", name: "Prostowanie nóg", equipment: "MACHINE" }] }) }));
vi.mock("@/utils/gyms", () => ({ useGyms: () => [{ id: "g1", name: "Dom" }, { id: "g2", name: "Just Gym" }] }));
vi.mock("@/utils/gymMachines", () => ({ useGymMachines: () => [] }));

afterEach(cleanup);

it("shows the weights at every gym and the earlier workouts with their gym (#657)", () => {
  const onClose = vi.fn();
  render(<ExerciseHistoryModal exerciseId="e1" name="Prostowanie nóg" onClose={onClose} />);
  const gyms = screen.getByTestId("exercise-gym-results").textContent!;
  expect(gyms).toMatch(/Dom.*50 kg/);
  expect(gyms).toMatch(/Just Gym.*70 kg/);
  expect(screen.getAllByTestId("session-row").map((r) => r.textContent)).toEqual([expect.stringContaining("Just Gym70 kg × 10"), expect.stringContaining("Dom50 kg × 10")]);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalled();
});
