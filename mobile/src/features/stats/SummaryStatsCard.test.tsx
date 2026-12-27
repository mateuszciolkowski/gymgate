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
const card = (tracking: boolean, { weightDue = false, onAddWeight = jest.fn() } = {}) =>
  renderThemed(<SummaryStatsCard stats={stats} tracking={tracking} weightDue={weightDue} onAddWeight={onAddWeight} />);
const slots = () => screen.getAllByTestId(/^summary-stat-/).map((el) => el.props.testID);
const disabled = (id: string) => screen.getByTestId(`summary-option-${id}`).props.accessibilityState.disabled;

beforeEach(() => {
  kv = new Map();
  setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
});
afterAll(() => setProgressionStore(null));

describe("SummaryStatsCard", () => {
  it("shows the default three stats with their values; Waga third only with weight tracking (ADR 053)", async () => {
    const first = await card(true);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-bodyWeight"]);
    await first.unmount();
    await card(false);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-lastRecord"]);
    expect(screen.getByText("1/3")).toBeOnTheScreen();
    // A screen reader hears the value, not only what the tap does.
    expect(screen.getByLabelText(/: 1\/3 .*\. Zmień statystyki$/)).toBeOnTheScreen();
  });

  it("picks exactly 3 in tap order, saves them on the device", async () => {
    await card(false);
    await fireEvent.press(screen.getByTestId("summary-stat-recordsThisMonth"));
    for (const id of ["weekThisGoal", "recordsThisMonth", "lastRecord"]) await fireEvent.press(screen.getByTestId(`summary-option-${id}`));
    expect(screen.getByTestId("summary-done")).toBeDisabled();
    expect(screen.getByText(/^1 h/)).toBeOnTheScreen();
    for (const id of ["lastWorkout", "timeThisMonth", "workoutsThisYear"]) await fireEvent.press(screen.getByTestId(`summary-option-${id}`));
    expect(disabled("weekStreak")).toBe(true);
    expect(screen.getByTestId("summary-done")).toBeEnabled();
    await fireEvent.press(screen.getByTestId("summary-done"));
    expect(slots()).toEqual(["summary-stat-lastWorkout", "summary-stat-timeThisMonth", "summary-stat-workoutsThisYear"]);
    expect(JSON.parse(kv.get(SUMMARY_STATS_STORAGE_KEY) ?? "")).toEqual(["lastWorkout", "timeThisMonth", "workoutsThisYear"]);
  });

  it("reads the stored choice", async () => {
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["recordsThisMonth", "timeThisMonth", "setsThisYear"]));
    await card(false);
    expect(slots()).toEqual(["summary-stat-recordsThisMonth", "summary-stat-timeThisMonth", "summary-stat-setsThisYear"]);
  });

  it("swaps a saved Ten rok for Waga once; a later pick of Ten rok is kept", async () => {
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    const first = await card(true);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-setsThisYear", "summary-stat-bodyWeight"]);
    await first.unmount();
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "workoutsThisYear", "setsThisYear"]));
    await card(false);
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-workoutsThisYear", "summary-stat-setsThisYear"]);
  });

  it("with weight tracking the Waga tile has a '+' badge and opens the entry; without it there is no tile by default (#380, ADR 053)", async () => {
    const onAddWeight = jest.fn();
    const first = await card(true, { onAddWeight });
    expect(screen.getAllByTestId("weight-add-badge")).toHaveLength(1);
    await fireEvent.press(screen.getByTestId("summary-stat-bodyWeight"));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
    await first.unmount();
    await card(false);
    expect(screen.queryByTestId("weight-add-badge")).toBeNull();
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
  });

  it("highlights the Waga tile only with tracking and no weight for today (ADR 061)", async () => {
    const hint = () => screen.getByTestId("summary-stat-bodyWeight").props.accessibilityHint;
    const first = await card(true, { weightDue: true });
    expect(hint()).toBe("Brak wagi z dzisiaj");
    await first.unmount();
    const second = await card(true);
    expect(hint()).toBeUndefined();
    await second.unmount();
    kv.set(SUMMARY_STATS_STORAGE_KEY, JSON.stringify(["weekThisGoal", "weekStreak", "bodyWeight"]));
    await card(false, { weightDue: true });
    expect(hint()).toBeUndefined();
  });

  it("without tracking Waga is an optional pick that opens the entry (ADR 061)", async () => {
    const onAddWeight = jest.fn();
    await card(false, { onAddWeight });
    await fireEvent.press(screen.getByTestId("summary-stat-recordsThisMonth"));
    await fireEvent.press(screen.getByTestId("summary-option-lastRecord"));
    await fireEvent.press(screen.getByTestId("summary-option-bodyWeight"));
    await fireEvent.press(screen.getByTestId("summary-done"));
    expect(slots()).toEqual(["summary-stat-weekThisGoal", "summary-stat-recordsThisMonth", "summary-stat-bodyWeight"]);
    await fireEvent.press(screen.getByTestId("summary-stat-bodyWeight"));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
  });
});
