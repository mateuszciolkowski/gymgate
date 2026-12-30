// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FirstExercise } from "./FirstExercise";

const data = vi.hoisted(() => ({ exercises: [] as unknown[], stats: [] as unknown[], plans: [] as unknown[] }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
afterEach(cleanup);

const names = () => screen.getAllByRole("button", { name: /^Dodaj: / }).map((b) => b.getAttribute("aria-label"));

it("a newcomer gets what most ready plans have, later the own most frequent ones, each added with one tap (ADR 141)", () => {
  const ready = (...ids: string[]) => ({ creatorUserId: null, items: ids.map((exerciseId) => ({ exerciseId })) });
  data.exercises = ["Przysiad", "Wiosłowanie", "Uginanie"].map((name) => ({ id: name, name, muscleGroups: ["CHEST"], photos: [] }));
  data.plans = [ready("Wiosłowanie"), ready("Wiosłowanie", "Przysiad"), { creatorUserId: "u2", items: [{ exerciseId: "Uginanie" }] }];
  const onAdd = vi.fn();
  const onOpenAll = vi.fn();
  render(<FirstExercise lastSets={new Map()} onAdd={onAdd} onOpenAll={onOpenAll} />);
  expect(names()).toEqual(["Dodaj: Wiosłowanie", "Dodaj: Przysiad"]);
  fireEvent.click(screen.getByRole("button", { name: "Dodaj: Przysiad" }));
  expect(onAdd).toHaveBeenCalledWith("Przysiad");
  fireEvent.click(screen.getByRole("button", { name: "Wszystkie ćwiczenia" }));
  expect(onOpenAll).toHaveBeenCalledOnce();
  cleanup();
  data.stats = [{ exerciseId: "Uginanie", totalWorkouts: 3 }];
  render(<FirstExercise lastSets={new Map([["Uginanie", "20 kg × 8, 20 kg × 7"]])} onAdd={onAdd} onOpenAll={onOpenAll} />);
  expect(names()).toEqual(["Dodaj: Uginanie"]);
  expect(screen.getByText("Ostatnio 20 kg × 8")).toBeTruthy();
});
