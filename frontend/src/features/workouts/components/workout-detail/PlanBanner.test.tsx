// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { WorkoutPlanItem } from "@/types";
import { PlanBanner } from "./PlanBanner";

const next = { exerciseId: "a", exercise: { id: "a", name: "Wyciskanie" } } as unknown as WorkoutPlanItem;

describe("PlanBanner (#383, #384)", () => {
  it("never offers Dodaj wszystkie: that lives on the empty workout only", () => {
    render(<PlanBanner next={next} onAdd={vi.fn()} onSkip={vi.fn()} />);
    expect(screen.getByText("Kolejne z planu")).toBeTruthy();
    expect(screen.queryByText(/Dodaj wszystkie/)).toBeNull();
  });
});
