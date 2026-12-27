// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Exercise, WorkoutPlan } from "@/types";
import { PlanMatchCard } from "./PlanMatchCard";

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}`, muscleGroups: ["CHEST"] } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Mocne pośladki Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = (own = plans) => {
  const props = { onChoose: vi.fn(), onOpenPlans: vi.fn(), onEmptyWorkout: vi.fn(), onDismiss: vi.fn() };
  render(<PlanMatchCard plans={own} exercises={[{ id: "e", name: "Ze zdjęciem", muscleGroups: ["CHEST"], photos: [{ id: "p", photoStage: "START", photoUrl: "a.jpeg" }] }, { id: "fly", name: "Rozpiętki na maszynie", muscleGroups: ["CHEST"] }] as unknown as Exercise[]} {...props} />);
  return props;
};
const row = () => within(screen.getByTestId("plan-match-day")).getAllByRole("listitem").map((li) => li.textContent);
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("PlanMatchCard (ADR 100)", () => {
  afterEach(cleanup);

  /** The answers after "Damski" / "Męski" up to the parts. */
  const REST = ["Dopiero zaczynam", "Siła", "3 dni", "Około godziny", "Sztangi i hantle też"];

  it("seven questions, then the plan one day at a time with every exercise on its own, and it can be chosen", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Męski");
    expect(document.activeElement?.textContent).toBe("Jak długo trenujesz?");
    expect(screen.getByText("Pytanie 2 z 7")).toBeTruthy();
    REST.forEach(tap);
    expect(screen.getByText("Pytanie 7 z 7")).toBeTruthy();
    tap("Wszystko po równo");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    expect(screen.queryByTestId("plan-match-note")).toBeNull();
    expect(row()).toEqual(["Ćwiczenie Trening AKlatka"]);
    expect(screen.getByRole("button", { name: "Pokaż zdjęcie" })).toBeTruthy();
    tap("Trening B");
    expect(row()).toEqual(["Ćwiczenie Trening BKlatka"]);
    tap("Wybieram ten plan");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }), null);
  });

  it("up to three parts to focus on; the plan gets exercises for them, marked, and is chosen with them (ADR 115)", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Męski");
    REST.forEach(tap);
    for (const name of ["Klatka", "Plecy", "Barki", "Brzuch", "Plecy", "Barki"]) tap(name);
    const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");
    expect([pressed("Klatka"), pressed("Plecy"), pressed("Brzuch")]).toEqual(["true", "false", "false"]);
    tap("Dalej");
    expect(screen.getByTestId("plan-match-note").textContent).toBe("Dopasowane do Ciebie: więcej na klatkę.");
    expect(row()).toEqual(["Ćwiczenie Trening AKlatka", "Rozpiętki na maszynieKlatka · dodane dla Ciebie"]);
    tap("Wybieram ten plan");
    const [first, fitted] = p.onChoose.mock.calls[0]!;
    expect(first.id).toBe("FBW Mężczyzna-Trening A");
    expect(fitted.get("FBW Mężczyzna-Trening A")).toEqual(["e", "fly"]);
  });

  it("the second plan can be seen and chosen", () => {
    const p = show();
    tap("Dobierz plan");
    tap("Damski");
    REST.forEach(tap);
    tap("Pośladki");
    tap("Dalej");
    expect(screen.getByRole("heading").textContent).toBe("Mocne pośladki Kobieta");
    tap("Zobacz też: FBW Kobieta");
    tap("Wybieram ten plan");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Kobieta-Trening A" }), null);
  });

  it("Pomiń goes on without an answer, Wstecz keeps the answers", () => {
    show();
    tap("Dobierz plan");
    expect(screen.queryByRole("button", { name: "Pomiń" })).toBeNull();
    tap("Męski");
    for (let i = 0; i < 5; i++) tap("Pomiń");
    tap("Wszystko po równo");
    expect(screen.getByRole("heading").textContent).toBe("FBW Mężczyzna");
    for (let i = 0; i < 7; i++) tap("Wstecz");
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
