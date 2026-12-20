// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Workout } from "@/types";
import { DraftWorkoutCard } from "./TrainingsScreen";

describe("DraftWorkoutCard", () => {
  it("declines exercise and set counts (1 ćwiczenie · 1 seria, not „1 ćwiczeń · 1 serii”)", () => {
    const workout = { id: "w1", workoutName: "Push", items: [{ sets: [{}] }] } as unknown as Workout;
    render(<DraftWorkoutCard workout={workout} onClick={vi.fn()} />);
    expect(screen.getByText(/1 ćwiczenie · 1 seria/)).toBeTruthy();
  });
});
