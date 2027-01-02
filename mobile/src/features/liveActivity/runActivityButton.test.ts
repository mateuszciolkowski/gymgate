import { runActivityButton } from "./useLiveActivity";
import { nextTarget, setTarget } from "./content";
import type { Workout } from "@/domain/types";

jest.mock("@/ui/alerts", () => ({ guardWrite: (fn: () => void) => fn() }));
const mockAddSet = jest.fn();
const mockAddItem = jest.fn();
jest.mock("@/db/repositories", () => ({ addSet: (...a: unknown[]) => mockAddSet(...a), addExerciseWithPair: (...a: unknown[]) => mockAddItem(...a) }));
// The timer on/off setting is checked inside startRest (RestTimerChip.test.tsx covers it); here only that the button calls it.
const mockStartRest = jest.fn();
jest.mock("@/features/workouts/restTimerStore", () => ({ startRest: (...a: unknown[]) => mockStartRest(...a) }));

const item = (id: string, order: number, supersetGroup: string | null = null, sets = 0) => ({ id, exerciseId: `e-${id}`, orderInWorkout: order, supersetGroup, sets: Array.from({ length: sets }, (_, n) => ({ id: `${id}-${n}` })) });
const w = { id: "w1", items: [item("i1", 1), item("i9", 2)] } as unknown as Workout;
const add = (itemId: string, after = 0) => setTarget({ itemId, weight: "50", repetitions: 5, after });
const act = jest.fn((fn: (ctx: unknown) => unknown) => fn("ctx"));

beforeEach(() => jest.clearAllMocks());

describe("Live Activity buttons (#339)", () => {
  it("add-set saves the set on the button to its exercise and starts the rest timer like a tap in the app", () => {
    expect(runActivityButton(add("i1"), w, act as never)).toBe(true);
    expect(mockAddSet).toHaveBeenCalledWith("ctx", "i1", { weight: "50", repetitions: 5 });
    expect(mockStartRest).toHaveBeenCalledWith("w1");
  });

  it("a second tap on the same button, and a button of an exercise that is gone, save nothing", () => {
    const after = { id: "w1", items: [item("i1", 1, null, 1)] } as unknown as Workout;
    expect(runActivityButton(add("i1"), after, act as never)).toBe(false);
    expect(runActivityButton(add("gone"), after, act as never)).toBe(false);
    expect(mockAddSet).not.toHaveBeenCalled();
    expect(mockStartRest).not.toHaveBeenCalled();
  });

  it("add-set after the first exercise of a superset pair starts no rest; after the second it does (#341)", () => {
    const pair = { id: "w1", items: [item("i1", 1, "g"), item("i2", 2, "g")] } as unknown as Workout;
    runActivityButton(add("i1"), pair, act as never);
    expect(mockAddSet).toHaveBeenCalledTimes(1);
    expect(mockStartRest).not.toHaveBeenCalled();
    runActivityButton(add("i2"), pair, act as never);
    expect(mockStartRest).toHaveBeenCalledWith("w1");
  });

  it("next-exercise adds the exercise once, without a rest, and unknown buttons do nothing", () => {
    expect(runActivityButton(nextTarget("e2"), w, act as never)).toBe(true);
    expect(mockAddItem).toHaveBeenCalledWith("ctx", "w1", "e2");
    expect(mockStartRest).not.toHaveBeenCalled();
    expect(runActivityButton(nextTarget("e-i1"), w, act as never)).toBe(false);
    expect(runActivityButton("other", w, act as never)).toBe(false);
    expect(runActivityButton("add-set", w, act as never)).toBe(false);
    expect(mockAddItem).toHaveBeenCalledTimes(1);
  });
});
