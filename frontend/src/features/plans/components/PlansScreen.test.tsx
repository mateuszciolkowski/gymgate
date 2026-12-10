// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PlansScreen } from "./PlansScreen";

const mockPlans: unknown[] = [];
vi.mock("@/contexts/data", () => ({
  useData: () => ({ plans: mockPlans, duplicatePlan: vi.fn(), favoritePlan: vi.fn(), unfavoritePlan: vi.fn(), deletePlan: vi.fn() }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me", isAdmin: false } }) }));

describe("PlansScreen tabs", () => {
  it("labels the built-in tab in Polish", () => {
    render(<PlansScreen onCreatePlan={() => {}} onEditPlan={() => {}} onStartWorkout={() => {}} />);
    expect(screen.queryByText("Built-in")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(screen.getByText("Brak wbudowanych planów")).toBeTruthy();
  });
});

describe("PlansScreen card actions", () => {
  afterEach(() => { mockPlans.length = 0; });

  it("shows a short 'Duplikuj' label that keeps the full accessible name", () => {
    mockPlans.push({
      id: "p1", name: "Cudzy", shortName: null, creatorUserId: "other", isPublic: true, isFavorite: true,
      createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", items: [],
    });
    render(<PlansScreen onCreatePlan={() => {}} onEditPlan={() => {}} onStartWorkout={() => {}} />);
    const btn = screen.getByRole("button", { name: "Duplikuj do moich" });
    expect(btn.textContent).toBe("Duplikuj");
    expect(screen.queryByRole("button", { name: "Edytuj" })).toBeNull();
  });
});

describe("PlansScreen start workout", () => {
  afterEach(() => { mockPlans.length = 0; });

  it("shows a primary 'Rozpocznij trening' on every plan and passes the plan to onStartWorkout", () => {
    const base = { shortName: "Push", isPublic: true, isFavorite: true, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", items: [] };
    mockPlans.push({ ...base, id: "own", name: "Moj", creatorUserId: "me" }, { ...base, id: "other", name: "Cudzy", creatorUserId: "other" });
    const onStart = vi.fn();
    render(<PlansScreen onCreatePlan={() => {}} onEditPlan={() => {}} onStartWorkout={onStart} />);
    const buttons = screen.getAllByRole("button", { name: "Rozpocznij trening" });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0][0].id).toBe("other"); // sorted A-Z: "Cudzy" first
  });
});
