// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Workout } from "@/types";
import { BottomNavigation } from "./BottomNavigation";

afterEach(cleanup);

const props = { activeTab: "trainings" as const, onTabChange: vi.fn() };
/** A workout in progress, by how many seconds ago it was started and last changed. */
const workout = (startedAgo: number, changedAgo: number) => {
  const at = (s: number) => new Date(Date.now() - s * 1000).toISOString();
  return { id: "w1", status: "DRAFT", createdAt: at(startedAgo), updatedAt: at(changedAgo), items: [] } as unknown as Workout;
};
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
    render(<BottomNavigation {...props} onAddWorkout={onAddWorkout} activeWorkout={workout(65, 5)} />);
    expect(order()[2]).toMatch(/^01:0\dWróć$/);
    expect(screen.queryByText("Trenuj")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /kontynuuj trening/ }));
    expect(onAddWorkout).toHaveBeenCalledTimes(1);
  });

  it("an abandoned workout stops at its last activity, as on its own screen", () => {
    render(<BottomNavigation {...props} onAddWorkout={vi.fn()} activeWorkout={workout(4 * 3600, 4 * 3600 - 334)} />);
    expect(order()[2]).toBe("05:34Wróć");
  });

  it("Statystyki light up Treningi: they are its second view (ADR 057)", () => {
    render(<BottomNavigation {...props} activeTab="stats" onAddWorkout={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Historia" }).getAttribute("aria-current")).toBe("page");
  });
});
