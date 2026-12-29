// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { loadWeightUnit, saveWeightUnit } from "@/utils/weightUnitStore";
import { UnitsSection } from "./UnitsSection";

const done = (gymId: string) => ({ id: gymId, status: "COMPLETED", workoutDate: "2026-12-01T10:00:00.000Z", gymId, items: [{ exerciseId: "row", sets: [{ weight: "60", repetitions: 8 }] }] });
const data = { workouts: [done("home"), done("club")], exercises: [{ id: "row", name: "Wiosłowanie" }] };
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { defaultGymId: "home" } }) }));
const gyms = [{ id: "home", name: "Dom" }, { id: "club", name: "Klub" }];
vi.mock("@/utils/gyms", () => ({ useGyms: () => gyms }));
const machines: never[] = [];
vi.mock("@/utils/gymMachines", () => ({ useGymMachines: () => machines }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);
const pressed = (group: string, unit: string) => within(screen.getByRole("group", { name: group })).getByRole("button", { name: unit }).getAttribute("aria-pressed");

it("lists an exercise in lb with all its gyms; a switch changes one of them and the row stays", () => {
  saveWeightUnit("row@club", "lb");
  render(<UnitsSection />);
  fireEvent.click(screen.getByRole("button", { name: /Kg czy funty na maszynach.*Funty: Wiosłowanie/ }));
  expect([pressed("Wiosłowanie, Dom", "Kilogramy"), pressed("Wiosłowanie, Klub", "Funty")]).toEqual(["true", "true"]);
  fireEvent.click(within(screen.getByRole("group", { name: "Wiosłowanie, Klub" })).getByRole("button", { name: "Kilogramy" }));
  expect(loadWeightUnit("row@club")).toBe("kg");
  expect(pressed("Wiosłowanie, Klub", "Kilogramy")).toBe("true");
  fireEvent.click(within(screen.getByRole("group", { name: "Wiosłowanie, Dom" })).getByRole("button", { name: "Funty" }));
  expect(loadWeightUnit("row@home")).toBe("lb");
});

it("nothing in lb: every exercise is listed and can be switched here (#640)", () => {
  render(<UnitsSection />);
  fireEvent.click(screen.getByRole("button", { name: /Kg czy funty na maszynach.*Wszystko w kg/ }));
  expect(screen.getByText(/Maszyna pokazuje funty/)).toBeTruthy();
  fireEvent.click(within(screen.getByRole("group", { name: "Wiosłowanie, Klub" })).getByRole("button", { name: "Funty" }));
  expect(loadWeightUnit("row@club")).toBe("lb");
});

it("the unit of statistics is picked and kept on the device", () => {
  render(<UnitsSection />);
  fireEvent.click(screen.getByRole("button", { name: /Statystyki.*Kilogramy/ }));
  fireEvent.click(screen.getByRole("button", { name: "lb" }));
  expect(localStorage.getItem("gymgate-stats-unit")).toBe("lb");
  expect(screen.getByText("Funty (lb)")).toBeTruthy();
});
