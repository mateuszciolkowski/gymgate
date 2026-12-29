// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { loadWeightUnit, saveWeightUnit, setUnitsFromHistory } from "@/utils/weightUnitStore";
import { StatsUnitRow } from "./StatsUnitRow";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  setUnitsFromHistory(new Map());
});

it("the unit of statistics is picked and kept on the device", () => {
  render(<StatsUnitRow />);
  fireEvent.click(screen.getByRole("button", { name: /statystykach.*Kilogramy/ }));
  fireEvent.click(screen.getByRole("button", { name: "lb" }));
  expect(localStorage.getItem("gymgate-stats-unit")).toBe("lb");
  expect(screen.getByText("Funty (lb)")).toBeTruthy();
});

it("machines are not listed here: they are switched in the workout (ADR 137)", () => {
  render(<StatsUnitRow />);
  expect(screen.queryByText(/maszyn/)).toBeNull();
});

it("a place takes its unit from the history, a choice on the device wins, and gyms do not mix (ADR 137)", () => {
  setUnitsFromHistory(new Map([["row@club", "lb"], ["row@home", "kg"]]));
  expect([loadWeightUnit("row@club"), loadWeightUnit("row@home"), loadWeightUnit("row@new")]).toEqual(["lb", "kg", "kg"]);
  saveWeightUnit("row@club", "kg");
  saveWeightUnit("row@home", "lb");
  expect([loadWeightUnit("row@club"), loadWeightUnit("row@home")]).toEqual(["kg", "lb"]);
});
