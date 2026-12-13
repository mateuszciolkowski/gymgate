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

  it("offline: the plan stays and the user is told at once (the PWA deletes plans online only)", () => {
    vi.useFakeTimers();
    data.deletePlan.mockClear();
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<PlansScreen onCreatePlan={vi.fn()} onEditPlan={vi.fn()} onStartWorkout={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(screen.getByText("Push dzień")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cofnij" })).toBeNull();
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).not.toHaveBeenCalled();
    online.mockRestore();
  });
});

describe("PlansScreen names (ADR 024)", () => {
  afterEach(cleanup);

  it("titles the card with the full name, shows the short one beside and finds the plan by either", () => {
    render(<PlansScreen onCreatePlan={vi.fn()} onEditPlan={vi.fn()} onStartWorkout={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Push dzień" })).toBeTruthy();
    expect(screen.getByText("• Skrót: Push")).toBeTruthy();
    const search = screen.getByPlaceholderText(/Szukaj/);
    for (const [query, found] of [["dzień", 1], ["push", 1], ["nogi", 0]] as const) {
      fireEvent.change(search, { target: { value: query } });
      expect(screen.queryAllByRole("heading", { name: "Push dzień" })).toHaveLength(found);
    }
  });
});
