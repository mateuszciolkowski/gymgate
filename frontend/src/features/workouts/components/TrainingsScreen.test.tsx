// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { saveWeightButton } from "@/utils/progressionStore";
import { TrainingsScreen } from "./TrainingsScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { weeklyGoals: null, bodyWeights: null }, saveBodyWeight: vi.fn() }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: [], plans: [], isLoading: false, createWorkout: vi.fn() }) }));

describe("TrainingsScreen: body weight card (ADR 038)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("is shown by default", () => {
    render(<TrainingsScreen onSelectWorkout={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.getByTestId("body-weight-card")).toBeTruthy();
  });

  it("is hidden when switched off in the settings", () => {
    saveWeightButton(false);
    render(<TrainingsScreen onSelectWorkout={vi.fn()} onOpenBodyWeight={vi.fn()} />);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
  });
});
