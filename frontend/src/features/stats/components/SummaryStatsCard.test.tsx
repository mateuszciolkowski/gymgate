// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { SUMMARY_STATS_STORAGE_KEY, summaryStats } from "@/utils/summaryStats";
import { SummaryStatsCard } from "./SummaryStatsCard";

const stats = summaryStats(
  [{ id: "a", status: "COMPLETED", workoutDate: "2026-12-15T10:00:00Z", createdAt: "2026-12-15T10:00:00Z", durationSeconds: 3600, items: [] }],
  new Date("2026-12-16T10:00:00Z"),
  { goals: [{ week: 0, goal: 3 }], timeZone: "Europe/Warsaw" },
);
const card = (tracking: boolean, { weightDue = false, onAddWeight = vi.fn() } = {}) =>
  render(<SummaryStatsCard stats={stats} tracking={tracking} weightDue={weightDue} onAddWeight={onAddWeight} />);
const slots = () => screen.getAllByTestId(/^summary-stat-/).map((el) => el.dataset.testid);
const option = (label: string) => within(screen.getByRole("dialog")).getByText(label).closest("button") as HTMLButtonElement;

describe("SummaryStatsCard", () => {
  beforeEach(() => localStorage.clear());

  it("shows the default three stats with their values; Waga third only with weight tracking (ADR 053)", () => {
    const first = card(true);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-bodyWeight"]);
    first.unmount();
    card(false);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-lastRecord"]);
    expect(screen.getByTestId("summary-stat-weekThisGoal").textContent).toBe("Ten tydzień1/3treningi");
  });

  it("picks exactly 3 in tap order, saves them on the device", () => {
    card(false);
    fireEvent.click(screen.getByTestId("summary-stat-recordsThisMonth"));
    const done = screen.getByText("Gotowe").closest("button") as HTMLButtonElement;
    for (const label of ["Treningi w tym tygodniu", "Rekordy w tym miesiącu", "Ostatni rekord"]) fireEvent.click(option(label));
    expect(done.disabled).toBe(true);
    expect(option("Czas w tym miesiącu").textContent).toContain("1 h");
    fireEvent.click(option("Ostatni trening"));
    fireEvent.click(option("Czas w tym miesiącu"));
    fireEvent.click(option("Treningi w tym roku"));
    expect(option("Seria tygodni").disabled).toBe(true);
    expect(done.disabled).toBe(false);
    fireEvent.click(done);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(slots()).toEqual(["summary-stat-lastWorkout", "summary-stat-timeThisMonth", "summary-stat-workoutsThisYear"]);
    expect(JSON.parse(localStorage.getItem(SUMMARY_STATS_STORAGE_KEY) ?? "")).toEqual(["lastWorkout", "timeThisMonth", "workoutsThisYear"]);
  });

  it("reads the stored choice", () => {
    localStorage.setItem(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["recordsThisMonth", "timeThisMonth", "setsThisYear"]));
    card(false);
    expect(slots()).toEqual(["summary-stat-recordsThisMonth", "summary-stat-timeThisMonth", "summary-stat-setsThisYear"]);
  });

  it("swaps a saved Ten rok for Waga once; a later pick of Ten rok is kept", () => {
    localStorage.setItem(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    const first = card(true);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-setsThisYear", "summary-stat-bodyWeight"]);
    first.unmount();
    localStorage.setItem(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    card(false);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-workoutsThisYear", "summary-stat-setsThisYear"]);
  });

  it("with weight tracking the Waga tile has a '+' badge and opens the entry; without it there is no tile by default (#380, ADR 053)", () => {
    const onAddWeight = vi.fn();
    const first = card(true, { onAddWeight });
    expect(within(screen.getByTestId("summary-stat-bodyWeight")).getByTestId("weight-add-badge").textContent).toBe("+");
    expect(screen.getAllByTestId("weight-add-badge")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("summary-stat-bodyWeight"));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
    first.unmount();
    card(false);
    expect(screen.queryByTestId("weight-add-badge")).toBeNull();
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
  });

  it("highlights the Waga tile only with tracking and no weight for today (ADR 061)", () => {
    const first = card(true, { weightDue: true });
    expect(screen.getByTestId("summary-stat-bodyWeight").dataset.due).toBe("true");
    first.unmount();
    const second = card(true);
    expect(screen.getByTestId("summary-stat-bodyWeight").dataset.due).toBeUndefined();
    second.unmount();
    localStorage.setItem(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "weekStreak", "bodyWeight"]));
    card(false, { weightDue: true });
    expect(screen.getByTestId("summary-stat-bodyWeight").dataset.due).toBeUndefined();
  });

  it("without tracking Waga is an optional pick that opens the entry (ADR 061)", () => {
    const onAddWeight = vi.fn();
    card(false, { onAddWeight });
    fireEvent.click(screen.getByTestId("summary-stat-recordsThisMonth"));
    fireEvent.click(option("Ostatni rekord"));
    fireEvent.click(option("Waga ciała"));
    fireEvent.click(screen.getByText("Gotowe"));
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-bodyWeight"]);
    expect(screen.getByTestId("summary-stat-bodyWeight").dataset.due).toBeUndefined();
    fireEvent.click(screen.getByTestId("summary-stat-bodyWeight"));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
  });
});
