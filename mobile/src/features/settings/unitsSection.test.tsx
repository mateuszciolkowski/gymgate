import { fireEvent, screen } from "@testing-library/react-native";
import { addItem, addSet, completeWorkout, createGym, createWorkout } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { setProgressionStore } from "./progressionStore";
import { UnitsSection } from "./UnitsSection";
import { loadWeightUnit, saveWeightUnit } from "./weightUnitStore";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({ useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db) }));

const ROW = "aaaaaaaa-0000-4000-8000-000000000001";
let kv: Map<string, string>;
beforeEach(() => {
  kv = new Map();
  setProgressionStore({ getItemSync: (k: string) => kv.get(k) ?? null, setItemSync: (k: string, v: string) => void kv.set(k, v) } as Parameters<typeof setProgressionStore>[0]);
});
afterEach(() => setProgressionStore(null));

function world() {
  const w = setupWorld();
  mockWorld.ctx = w.ctx;
  seedExercise(w.db, ROW, "Wiosłowanie");
  const gyms = ["Dom", "Klub"].map((name) => createGym(w.ctx, { name }).id);
  for (const gymId of gyms) {
    const workout = createWorkout(w.ctx, { workoutDate: "2026-12-01T12:00:00.000Z", gymId });
    addSet(w.ctx, addItem(w.ctx, workout.id, ROW).id, { weight: 60, repetitions: 8 });
    completeWorkout(w.ctx, workout.id, 100);
  }
  return { home: `${ROW}@${gyms[0]}`, club: `${ROW}@${gyms[1]}` };
}
const selected = (testID: string) => screen.getByTestId(testID).props.accessibilityState.selected;

it("lists an exercise in lb with all its gyms; a switch changes one of them and the row stays (ADR 086)", async () => {
  const { home, club } = world();
  saveWeightUnit(club, "lb");
  await renderThemed(<UnitsSection />);
  expect(screen.getByTestId("settings-machine-units")).toHaveTextContent("Kg czy funty na maszynachFunty: Wiosłowanie");
  await fireEvent.press(screen.getByTestId("settings-machine-units"));
  expect([selected(`unit-${home}-kg`), selected(`unit-${club}-lb`)]).toEqual([true, true]);
  await fireEvent.press(screen.getByTestId(`unit-${club}-kg`));
  expect(loadWeightUnit(club)).toBe("kg");
  expect(selected(`unit-${club}-kg`)).toBe(true);
  await fireEvent.press(screen.getByTestId(`unit-${home}-lb`));
  expect(loadWeightUnit(home)).toBe("lb");
});

it("nothing in lb: every exercise is listed and can be switched here (#640); the unit of statistics is kept on the device", async () => {
  const { club } = world();
  await renderThemed(<UnitsSection />);
  await fireEvent.press(screen.getByTestId("settings-machine-units"));
  expect(screen.getByText(/Maszyna pokazuje funty/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId(`unit-${club}-lb`));
  expect(loadWeightUnit(club)).toBe("lb");
  await fireEvent.press(screen.getByLabelText("Zamknij"));
  await fireEvent.press(screen.getByTestId("settings-stats-unit"));
  await fireEvent.press(screen.getByTestId("stats-unit-lb"));
  expect(kv.get("gymgate-stats-unit")).toBe("lb");
  expect(screen.getByTestId("settings-stats-unit")).toHaveTextContent("StatystykiFunty (lb)");
});
