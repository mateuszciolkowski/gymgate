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
    render(<PlansScreen onCreatePlan={() => {}} onEditPlan={() => {}} />);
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
    render(<PlansScreen onCreatePlan={() => {}} onEditPlan={() => {}} />);
    const btn = screen.getByRole("button", { name: "Duplikuj do moich" });
    expect(btn.textContent).toBe("Duplikuj");
    expect(screen.queryByRole("button", { name: "Edytuj" })).toBeNull();
  });
});
