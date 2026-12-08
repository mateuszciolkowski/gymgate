// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PlansScreen } from "./PlansScreen";

vi.mock("@/contexts/data", () => ({
  useData: () => ({ plans: [], duplicatePlan: vi.fn(), favoritePlan: vi.fn(), unfavoritePlan: vi.fn(), deletePlan: vi.fn() }),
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
