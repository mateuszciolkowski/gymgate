// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutPlan } from "@/types";
import { PlanMatchCard } from "./PlanMatchCard";

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}` } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Pośladki i całe ciało Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = (own = plans) => {
  const props = { onChoose: vi.fn(), onOpenPlans: vi.fn(), onEmptyWorkout: vi.fn() };
  render(<PlanMatchCard plans={own} {...props} />);
  return props;
};
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("PlanMatchCard (ADR 100)", () => {
  afterEach(cleanup);

  it("a beginner answers two questions, sees the plan with its days and chooses it", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Męski");
    expect(document.activeElement?.textContent).toBe("Jak długo trenujesz?");
    tap("Dopiero zaczynam");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    expect(screen.getByTestId("plan-match-days").textContent).toBe("Trening AĆwiczenie Trening ATrening BĆwiczenie Trening B");
    tap("Wybieram ten plan");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }));
  });

  it("the second plan can be seen and chosen", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Damski");
    tap("Dopiero zaczynam");
    tap("Pośladki");
    expect(screen.getByRole("heading").textContent).toBe("Pośladki i całe ciało Kobieta");
    tap("Zobacz też: FBW Kobieta");
    tap("Wybieram ten plan");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Kobieta-Trening A" }));
  });

  it("Pomiń goes on without an answer, Wstecz keeps the answers", () => {
    show();
    tap("Dobierz plan");
    expect(screen.queryByRole("button", { name: "Pomiń" })).toBeNull();
    tap("Męski");
    tap("Pomiń");
    tap("Pomiń");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    tap("Wstecz");
    tap("Wstecz");
    tap("Wstecz");
    expect(screen.getByRole("button", { name: "Męski" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("without built-in plans on the device only the blank workout is offered", () => {
    const p = show([]);
    expect(screen.queryByText("Dobierz plan")).toBeNull();
    expect(screen.queryByText("Gotowe plany")).toBeNull();
    tap("Pusty trening");
    expect(p.onEmptyWorkout).toHaveBeenCalledTimes(1);
  });
});
