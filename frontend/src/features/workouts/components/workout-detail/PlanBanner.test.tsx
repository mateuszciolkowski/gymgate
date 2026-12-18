// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutPlanItem } from "@/types";
import { PlanBanner } from "./PlanBanner";

const next = { exerciseId: "a", exercise: { id: "a", name: "Wyciskanie" } } as unknown as WorkoutPlanItem;

describe("PlanBanner add all (#337)", () => {
  it("offers Dodaj wszystkie (N) from two remaining exercises", () => {
    const onAddAll = vi.fn();
    render(<PlanBanner next={next} onAdd={vi.fn()} onSkip={vi.fn()} remainingCount={4} onAddAll={onAddAll} />);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj wszystkie (4)" }));
    expect(onAddAll).toHaveBeenCalledTimes(1);
  });

  it("hides it when one or none is left", () => {
    render(<PlanBanner next={next} onAdd={vi.fn()} onSkip={vi.fn()} remainingCount={1} onAddAll={vi.fn()} />);
    expect(screen.queryByText(/Dodaj wszystkie/)).toBeNull();
  });
});
