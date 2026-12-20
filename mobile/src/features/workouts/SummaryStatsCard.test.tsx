import { fireEvent, screen } from "@testing-library/react-native";
import { SUMMARY_STATS_STORAGE_KEY, summaryStats } from "@/domain/summaryStats";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { SummaryStatsCard } from "./SummaryStatsCard";

const stats = summaryStats(
  [{ id: "a", status: "COMPLETED", workoutDate: "2026-12-15T10:00:00Z", createdAt: "2026-12-15T10:00:00Z", durationSeconds: 3600, items: [] }],
  new Date("2026-12-16T10:00:00Z"),
  { goals: [{ week: 0, goal: 3 }], timeZone: "Europe/Warsaw" },
);
let kv: Map<string, string>;
const slots = () => screen.getAllByTestId(/^summary-stat-/).map((el) => el.props.testID);
const disabled = (id: string) => screen.getByTestId(`summary-option-${id}`).props.accessibilityState.disabled;

beforeEach(() => {
  kv = new Map();
  setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
});
afterAll(() => setProgressionStore(null));

describe("SummaryStatsCard", () => {
  it("shows the default three stats with their values; Waga third only with weight tracking (ADR 053)", async () => {
    const first = await renderThemed(<SummaryStatsCard stats={stats} onAddWeight={jest.fn()} />);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-weekStreak", "summary-stat-bodyWeight"]);
    await first.unmount();
    await renderThemed(<SummaryStatsCard stats={stats} />);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-weekStreak", "summary-stat-workoutsThisYear"]);
    expect(screen.getByText("1/3")).toBeOnTheScreen();
  });

  it("picks exactly 3 in tap order, saves them on the device", async () => {
    await renderThemed(<SummaryStatsCard stats={stats} />);
    await fireEvent.press(screen.getByTestId("summary-stat-weekStreak"));
    for (const id of ["weekThisGoal", "weekStreak", "workoutsThisYear"]) await fireEvent.press(screen.getByTestId(`summary-option-${id}`));
    expect(screen.getByTestId("summary-done")).toBeDisabled();
    expect(screen.getByText(/^1h 0m/)).toBeOnTheScreen();
    for (const id of ["lastWorkout", "timeThisMonth", "workoutsThisYear"]) await fireEvent.press(screen.getByTestId(`summary-option-${id}`));
    expect(disabled("weekStreak")).toBe(true);
    expect(screen.getByTestId("summary-done")).toBeEnabled();
    await fireEvent.press(screen.getByTestId("summary-done"));
    expect(slots()).toEqual(["summary-stat-lastWorkout", "summary-stat-timeThisMonth", "summary-stat-workoutsThisYear"]);
    expect(JSON.parse(kv.get(SUMMARY_STATS_STORAGE_KEY) ?? "")).toEqual(["lastWorkout", "timeThisMonth", "workoutsThisYear"]);
  });

  it("reads the stored choice", async () => {
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["recordsThisMonth", "timeThisMonth", "setsThisYear"]));
    await renderThemed(<SummaryStatsCard stats={stats} />);
    expect(slots()).toEqual(["summary-stat-recordsThisMonth", "summary-stat-timeThisMonth", "summary-stat-setsThisYear"]);
  });

  it("swaps a saved Ten rok for Waga once; a later pick of Ten rok is kept", async () => {
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    const first = await renderThemed(<SummaryStatsCard stats={stats} onAddWeight={jest.fn()} />);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-setsThisYear", "summary-stat-bodyWeight"]);
    await first.unmount();
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    await renderThemed(<SummaryStatsCard stats={stats} />);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-workoutsThisYear", "summary-stat-setsThisYear"]);
  });

  it("with weight tracking the Waga tile has a '+' badge and opens the entry; without it there is no tile (#380, ADR 053)", async () => {
    const onAddWeight = jest.fn();
    const first = await renderThemed(<SummaryStatsCard stats={stats} onAddWeight={onAddWeight} />);
    expect(screen.getAllByTestId("weight-add-badge")).toHaveLength(1);
    await fireEvent.press(screen.getByTestId("summary-stat-bodyWeight"));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
    await first.unmount();
    await renderThemed(<SummaryStatsCard stats={stats} />);
    expect(screen.queryByTestId("weight-add-badge")).toBeNull();
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
  });
});
