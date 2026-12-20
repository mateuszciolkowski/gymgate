// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BottomNavigation } from "./BottomNavigation";

afterEach(cleanup);

const props = { activeTab: "trainings" as const, onTabChange: vi.fn() };
const order = () => screen.getAllByRole("button").map((b) => b.textContent);

describe("BottomNavigation (#248)", () => {
  it("shows a labelled plus between two pairs of labelled tabs", () => {
    const onAddWorkout = vi.fn();
    render(<BottomNavigation {...props} onAddWorkout={onAddWorkout} />);
    expect(order()).toEqual(["Start", "Historia", "Trenuj", "Ćwiczenia", "Plany"]);
    fireEvent.click(screen.getByRole("button", { name: /nowy trening/ }));
    expect(onAddWorkout).toHaveBeenCalledTimes(1);
  });

  it("puts the running timer in the centre", () => {
    const onAddWorkout = vi.fn();
    const startedAt = new Date(Date.now() - 65_000).toISOString();
    render(<BottomNavigation {...props} onAddWorkout={onAddWorkout} hasActiveWorkout workoutStartedAt={startedAt} />);
    expect(order()[2]).toMatch(/^01:0\dWróć$/);
    expect(screen.queryByText("Trenuj")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /kontynuuj trening/ }));
    expect(onAddWorkout).toHaveBeenCalledTimes(1);
  });

  it("Statystyki light up Treningi: they are its second view (ADR 057)", () => {
    render(<BottomNavigation {...props} activeTab="stats" onAddWorkout={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Historia" }).getAttribute("aria-current")).toBe("page");
  });
});
