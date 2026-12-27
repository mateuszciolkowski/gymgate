// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Exercise, WorkoutPlan } from "@/types";
import { PlanMatchCard } from "./PlanMatchCard";

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}`, muscleGroups: ["CHEST"] } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Pośladki i całe ciało Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = (own = plans) => {
  const props = { onChoose: vi.fn(), onOpenPlans: vi.fn(), onEmptyWorkout: vi.fn(), onDismiss: vi.fn() };
  render(<PlanMatchCard plans={own} exercises={[{ id: "e", name: "Ze zdjęciem", muscleGroups: ["CHEST"], photos: [{ id: "p", photoStage: "START", photoUrl: "a.jpeg" }] } as unknown as Exercise]} {...props} />);
  return props;
};
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("PlanMatchCard (ADR 100)", () => {
  afterEach(cleanup);

  it("four questions, then the plan one day at a time with every exercise on its own, and it can be chosen", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Męski");
    expect(document.activeElement?.textContent).toBe("Jak długo trenujesz?");
    expect(screen.getByText("Pytanie 2 z 4")).toBeTruthy();
    tap("Dopiero zaczynam");
    tap("3 dni");
    expect(screen.queryByText("Pośladki")).toBeNull();
    tap("Siła");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    const row = () => within(screen.getByTestId("plan-match-day")).getAllByRole("listitem").map((li) => li.textContent);
    expect(row()).toEqual(["Ćwiczenie Trening AKlatka"]);
    expect(screen.getByRole("button", { name: "Pokaż zdjęcie" })).toBeTruthy();
    tap("Trening B");
    expect(row()).toEqual(["Ćwiczenie Trening BKlatka"]);
    tap("Wybieram ten plan");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }));
  });

  it("the second plan can be seen and chosen", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Damski");
    tap("Dopiero zaczynam");
    tap("3 dni");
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
    tap("Pomiń");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    for (let i = 0; i < 4; i++) tap("Wstecz");
    expect(screen.getByRole("button", { name: "Męski" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("another version of the plan starts the focus question over", () => {
    show();
    tap("Dobierz plan");
    for (const name of ["Damski", "Dopiero zaczynam", "3 dni", "Pośladki"]) tap(name);
    for (let i = 0; i < 4; i++) tap("Wstecz");
    for (const name of ["Męski", "Dopiero zaczynam", "3 dni"]) tap(name);
    for (const name of ["Całe ciało po równo", "Większe mięśnie", "Siła"]) expect(screen.getByRole("button", { name }).getAttribute("aria-pressed")).toBe("false");
  });

  it("without built-in plans on the device only the blank workout is offered", () => {
    const p = show([]);
    expect(screen.queryByText("Dobierz plan")).toBeNull();
    expect(screen.queryByText("Gotowe plany")).toBeNull();
    tap("Pusty trening");
    expect(p.onEmptyWorkout).toHaveBeenCalledTimes(1);
  });
});
