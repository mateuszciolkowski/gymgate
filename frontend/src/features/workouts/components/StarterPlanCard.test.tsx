// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutPlan } from "@/types";
import { StarterPlanCard } from "./StarterPlanCard";

const plan = (id: string, name: string, items = 5): WorkoutPlan =>
  ({ id, name, shortName: "FBW Trening A", creatorUserId: null, isPublic: true, isFavorite: false, items: Array(items).fill({}), createdAt: "", updatedAt: "" }) as WorkoutPlan;
const plans = [plan("m", "FBW Mężczyzna - Trening A - v1", 6), plan("w", "FBW Kobieta - Trening A - v1")];

describe("StarterPlanCard (#209)", () => {
  it("men/women, then Rozpocznij starts that built-in plan", () => {
    const onStart = vi.fn();
    render(<StarterPlanCard plans={plans} onStart={onStart} onEmptyWorkout={vi.fn()} />);
    fireEvent.click(screen.getByText("Mężczyzna"));
    expect(screen.getByText(/FBW Trening A · 6 ćwiczeń/)).toBeTruthy();
    fireEvent.click(screen.getByText("Rozpocznij"));
    expect(onStart).toHaveBeenCalledWith(plans[0]);
  });

  it("Wróć goes back to the choice; Pusty trening opens a blank one", () => {
    const onEmpty = vi.fn();
    render(<StarterPlanCard plans={plans} onStart={vi.fn()} onEmptyWorkout={onEmpty} />);
    fireEvent.click(screen.getByText("Kobieta"));
    fireEvent.click(screen.getByText("Wróć"));
    expect(screen.getByText("Mężczyzna")).toBeTruthy();
    fireEvent.click(screen.getByText("Pusty trening"));
    expect(onEmpty).toHaveBeenCalledTimes(1);
  });

  it("without built-in plans on the device only the blank workout is offered", () => {
    render(<StarterPlanCard plans={[]} onStart={vi.fn()} onEmptyWorkout={vi.fn()} />);
    expect(screen.queryByText("Mężczyzna")).toBeNull();
    expect(screen.queryByText(/Wybierz wersję planu/)).toBeNull();
    expect(screen.getByText("Pusty trening")).toBeTruthy();
  });
});
