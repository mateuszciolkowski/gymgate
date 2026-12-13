// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PlansScreen } from "./PlansScreen";

const data = vi.hoisted(() => ({
  plans: [{ id: "p1", name: "Push dzień", shortName: "Push", creatorUserId: "u1", isPublic: false, isFavorite: true, items: [], createdAt: "", updatedAt: "" }],
  deletePlan: vi.fn(() => Promise.resolve()),
}));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

describe("PlansScreen delete with undo (ADR 023)", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hides the plan at once, 'Cofnij' brings it back, and the delete is written after the undo window", () => {
    vi.useFakeTimers();
    render(<PlansScreen onCreatePlan={vi.fn()} onEditPlan={vi.fn()} onStartWorkout={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(screen.queryByText("Push dzień")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cofnij" }));
    expect(screen.getByText("Push dzień")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).toHaveBeenCalledExactlyOnceWith("p1");
  });
});
