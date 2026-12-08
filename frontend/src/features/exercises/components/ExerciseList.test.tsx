// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExerciseList } from "./ExerciseList";

vi.mock("@/contexts/data", () => ({
  useData: () => ({
    exercises: [{ id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"], photos: [] }],
    stats: [],
    isLoading: false,
  }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" } }) }));

describe("ExerciseList filters", () => {
  it("offers sort, performed and own filters, but no photo filter (#122)", () => {
    render(<ExerciseList mode="manage" />);
    expect(screen.getByText("A → Z")).toBeTruthy();
    expect(screen.getByText("Wykonywane")).toBeTruthy();
    expect(screen.getByText("Moje własne")).toBeTruthy();
    expect(screen.queryByText("Ze zdjęciem")).toBeNull();
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
  });
});
