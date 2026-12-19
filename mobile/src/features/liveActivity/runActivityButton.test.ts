import { runActivityButton } from "./useLiveActivity";
import type { Workout } from "@/domain/types";

jest.mock("@/ui/alerts", () => ({ guardWrite: (fn: () => void) => fn() }));
const mockAddSet = jest.fn();
const mockAddItem = jest.fn();
jest.mock("@/db/repositories", () => ({ addSet: (...a: unknown[]) => mockAddSet(...a), addExerciseWithPair: (...a: unknown[]) => mockAddItem(...a) }));
// The timer on/off setting is checked inside startRest (RestTimerChip.test.tsx covers it); here only that the button calls it.
const mockStartRest = jest.fn();
jest.mock("@/features/workouts/restTimerStore", () => ({ startRest: (...a: unknown[]) => mockStartRest(...a) }));

const item = (id: string, order: number, supersetGroup: string | null = null) => ({ id, orderInWorkout: order, supersetGroup });
const w = { id: "w1", items: [item("i1", 1)] } as unknown as Workout;
const guide = { proposal: { itemId: "i1", weight: 50, repetitions: 5 }, nextExerciseId: "e2" } as never;
const act = jest.fn((fn: (ctx: unknown) => unknown) => fn("ctx"));

beforeEach(() => jest.clearAllMocks());

describe("Live Activity buttons (#339)", () => {
  it("add-set saves the set and starts the rest timer like a tap in the app", () => {
    expect(runActivityButton("add-set", w, guide, act as never)).toBe(true);
    expect(mockAddSet).toHaveBeenCalledWith("ctx", "i1", { weight: 50, repetitions: 5 });
    expect(mockStartRest).toHaveBeenCalledWith("w1");
  });

  it("add-set after the first exercise of a superset pair starts no rest; after the second it does (#341)", () => {
    const pair = { id: "w1", items: [item("i1", 1, "g"), item("i2", 2, "g")] } as unknown as Workout;
    runActivityButton("add-set", pair, { proposal: { itemId: "i1", weight: 50, repetitions: 5 } } as never, act as never);
    expect(mockAddSet).toHaveBeenCalledTimes(1);
    expect(mockStartRest).not.toHaveBeenCalled();
    runActivityButton("add-set", pair, { proposal: { itemId: "i2", weight: 50, repetitions: 5 } } as never, act as never);
    expect(mockStartRest).toHaveBeenCalledWith("w1");
  });

  it("next-exercise adds the exercise without a rest, and unknown buttons do nothing", () => {
    expect(runActivityButton("next-exercise", w, guide, act as never)).toBe(true);
    expect(mockAddItem).toHaveBeenCalledWith("ctx", "w1", "e2");
    expect(mockStartRest).not.toHaveBeenCalled();
    expect(runActivityButton("other", w, guide, act as never)).toBe(false);
    expect(runActivityButton("add-set", w, {} as never, act as never)).toBe(false);
  });
});
