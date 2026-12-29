import { fireEvent, screen } from "@testing-library/react-native";
import { addItem, addSet, completeWorkout, createGym, createWorkout } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { setProgressionStore } from "./progressionStore";
import { useUnitsFromHistory } from "@/features/workouts/useUnitsFromHistory";
import { StatsUnitRow } from "./StatsUnitRow";
import { loadWeightUnit, saveWeightUnit, setUnitsFromHistory } from "./weightUnitStore";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({ useDb: () => ({ db: mockWorld.ctx.db }), useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db) }));

const ROW = "aaaaaaaa-0000-4000-8000-000000000001";
let kv: Map<string, string>;
beforeEach(() => {
  kv = new Map();
  setProgressionStore({ getItemSync: (k: string) => kv.get(k) ?? null, setItemSync: (k: string, v: string) => void kv.set(k, v) } as Parameters<typeof setProgressionStore>[0]);
});
afterEach(() => {
  setProgressionStore(null);
  setUnitsFromHistory(new Map());
});

function world() {
  const w = setupWorld();
  mockWorld.ctx = w.ctx;
  seedExercise(w.db, ROW, "Wiosłowanie");
  const gyms = ["Dom", "Klub"].map((name) => createGym(w.ctx, { name }).id);
  for (const [i, gymId] of gyms.entries()) {
    const workout = createWorkout(w.ctx, { workoutDate: "2026-12-01T12:00:00.000Z", gymId });
    addSet(w.ctx, addItem(w.ctx, workout.id, ROW).id, { weight: i === 1 ? 61.23 : 60, repetitions: 8 });
    completeWorkout(w.ctx, workout.id, 100);
  }
  return { home: `${ROW}@${gyms[0]}`, club: `${ROW}@${gyms[1]}` };
}
const Units = () => {
  useUnitsFromHistory();
  return <StatsUnitRow />;
};

it("each gym keeps its own unit, read from the history; a choice on the phone wins (ADR 137)", async () => {
  const { home, club } = world();
  await renderThemed(<Units />);
  expect([loadWeightUnit(home), loadWeightUnit(club), loadWeightUnit(`${ROW}@new`)]).toEqual(["kg", "lb", "kg"]);
  saveWeightUnit(club, "kg");
  saveWeightUnit(home, "lb");
  expect([loadWeightUnit(home), loadWeightUnit(club)]).toEqual(["lb", "kg"]);
});

it("the settings have only the unit of statistics, kept on the device", async () => {
  await renderThemed(<StatsUnitRow />);
  expect(screen.queryByText(/maszyn/)).toBeNull();
  await fireEvent.press(screen.getByTestId("settings-stats-unit"));
  await fireEvent.press(screen.getByTestId("stats-unit-lb"));
  expect(kv.get("gymgate-stats-unit")).toBe("lb");
  expect(screen.getByTestId("settings-stats-unit")).toHaveTextContent("Jednostka w statystykachFunty (lb)");
});
