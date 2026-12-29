import { outbox } from "../schema";
import { outboxOps, seedExercise, setupWorld } from "../testing";
import { operationSchema } from "../../sync/wireFixture";
import { applyPull } from "../../sync/apply";
import { emptyPull } from "../../sync/testApi";
import { addItem, addSet, completeWorkout, createWorkout, getAllStats, getProfile, getProgression, getWorkout, listExercises, setExerciseTimed, updateSet } from ".";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PLANK = uuid(1);
const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false, activeWorkoutId: null };
const pull = (timedExercises?: Record<string, boolean> | null) => emptyPull({ upserts: { ...emptyPull().upserts, profile: { ...me, timedExercises } } });

describe("timed exercises (ADR 128)", () => {
  it("a timed set keeps the seconds and 0 repetitions, in the row and on the wire; the time can be corrected", () => {
    const { ctx, db } = setupWorld();
    seedExercise(db, PLANK, "Plank");
    const w = createWorkout(ctx);
    const item = addItem(ctx, w.id, PLANK);
    const set = addSet(ctx, item.id, { weight: 0, repetitions: 0, durationSeconds: 45 });
    expect(set).toMatchObject({ weight: "0", repetitions: 0, durationSeconds: 45 });
    updateSet(ctx, set.id, { durationSeconds: 50 });
    expect(getWorkout(db, w.id)!.items[0]!.sets).toMatchObject([{ repetitions: 0, durationSeconds: 50 }]);
    const ops = outboxOps(db).filter((o) => String(o.type).startsWith("set."));
    expect(ops).toMatchObject([
      { type: "set.add", repetitions: 0, durationSeconds: 45 },
      { type: "set.update", durationSeconds: 50 },
    ]);
    // Test ids are not uuids; the wire wants them.
    for (const op of ops) expect(operationSchema.safeParse({ ...op, id: uuid(2), ...("itemId" in op && { itemId: uuid(3) }) }).error).toBeUndefined();
    for (const seconds of [0, 1.5, 3601]) expect(() => addSet(ctx, item.id, { weight: 0, repetitions: 0, durationSeconds: seconds })).toThrow("Wpisz czas od 1 sekundy do 60 minut");
    expect(() => addSet(ctx, item.id, { weight: 0, repetitions: 0 })).toThrow("co najmniej 1 powtórzenie");
  });

  it("statistics as on the server: timed sets give no weight, a workout with only those still counts as done", () => {
    const { ctx, db } = setupWorld();
    seedExercise(db, PLANK, "Plank");
    const done = (sets: { weight: number; repetitions: number; durationSeconds?: number }[]) => {
      const w = createWorkout(ctx);
      const item = addItem(ctx, w.id, PLANK);
      for (const s of sets) addSet(ctx, item.id, s);
      completeWorkout(ctx, w.id, 60);
    };
    done([{ weight: 10, repetitions: 0, durationSeconds: 45 }]);
    expect(getAllStats(db)).toMatchObject([{ maxWeight: "0", maxWeightReps: 0, lastReps: 0, totalWorkouts: 1 }]);
    done([{ weight: 20, repetitions: 0, durationSeconds: 45 }, { weight: 5, repetitions: 12 }]);
    done([{ weight: 30, repetitions: 0, durationSeconds: 45 }]);
    expect(getAllStats(db)).toMatchObject([{ maxWeight: "5", maxWeightReps: 12, lastWeight: "5", lastReps: 12, totalWorkouts: 3 }]);
    expect(getProgression(db, PLANK).points).toMatchObject([{ maxSetWeight: 5, repetitionsAtMaxSet: 12, volume: 60 }]);
  });

  it("the person's own choice wins over the default, is queued, and survives a pull while unsent", () => {
    const { ctx, db } = setupWorld();
    seedExercise(db, PLANK, "Plank");
    const timed = () => listExercises(db).find((e) => e.id === PLANK)!.timed;
    expect(timed()).toBe(false);
    setExerciseTimed(ctx, PLANK, true);
    expect(timed()).toBe(true);
    const item = addItem(ctx, createWorkout(ctx).id, PLANK);
    expect(getWorkout(db, item.workoutId)!.items[0]!.exercise.timed).toBe(true);
    const op = outboxOps(db)[0]!;
    expect(op).toMatchObject({ type: "profile.setExerciseTimed", id: "u1", exerciseId: PLANK, timed: true });
    expect(operationSchema.safeParse({ ...op, id: uuid(4) }).error).toBeUndefined();
    applyPull(db, pull({ [PLANK]: false }));
    expect(timed()).toBe(true);
    db.delete(outbox).run();
    applyPull(db, pull(undefined)); // an older server
    expect(timed()).toBe(true);
    applyPull(db, pull({ [PLANK]: false }));
    expect(getProfile(db)?.timedExercises).toEqual({ [PLANK]: false });
    expect(timed()).toBe(false);
  });
});
