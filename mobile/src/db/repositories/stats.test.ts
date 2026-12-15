import { seedExercise, setupWorld } from "../testing";
import { addItem, addSet, completeWorkout, completedStatsKey, createWorkout, deleteSet, getAllStats, getExerciseStats, getProgression, getStatsMap, getStatsOverview, updateSet } from "./index";

const E = "aaaaaaaa-0000-4000-8000-000000000001";

describe("stats queries over the local database", () => {
  it("feed domain/stats.ts from completed workouts only (derived, never stored)", () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, E, "Bench");
    const day = (d: string, sets: Array<[number, number]>, complete = true) => {
      const w = createWorkout(ctx, { workoutDate: `${d}T00:00:00.000Z` });
      const item = addItem(ctx, w.id, E);
      sets.forEach(([weight, repetitions]) => addSet(ctx, item.id, { weight, repetitions }));
      if (complete) completeWorkout(ctx, w.id, 100);
    };
    day("2026-03-01", [[60, 5], [62.5, 4]]);
    day("2026-03-08", [[65, 3]]);
    day("2026-03-09", [[200, 1]], false);

    expect(getExerciseStats(db, E)).toMatchObject({ maxWeight: "65", maxWeightReps: 3, lastWeight: "65", totalWorkouts: 2 });
    expect(getAllStats(db)).toHaveLength(1);
    expect(getProgression(db, E, { metric: "volume" }).points.map((p) => p.value)).toEqual([300 + 250, 195]);
    expect(getStatsOverview(db, new Date("2026-03-10T00:00:00.000Z"))).toEqual({
      workoutsLastMonth: 2,
      workoutsLastYear: 2,
      totalSets: 3,
      totalVolume: 745,
    });
  });
});

describe("completedStatsKey / getStatsMap (#192)", () => {
  function world() {
    const { db, ctx } = setupWorld();
    seedExercise(db, E, "Bench");
    const w = createWorkout(ctx);
    const item = addItem(ctx, w.id, E);
    const set = addSet(ctx, item.id, { weight: 60, repetitions: 5 });
    return { db, ctx, w, item, set };
  }

  it("is untouched by writes to a DRAFT workout and serves the cached map", () => {
    const { db, ctx, w } = world();
    completeWorkout(ctx, w.id, 100);
    const draft = createWorkout(ctx);
    const draftItem = addItem(ctx, draft.id, E);
    const key = completedStatsKey(db);
    const first = getStatsMap(db);
    addSet(ctx, draftItem.id, { weight: 100, repetitions: 1 });
    addSet(ctx, draftItem.id, { weight: 101, repetitions: 1 });
    expect(completedStatsKey(db)).toBe(key);
    expect(getStatsMap(db)).toBe(first);
  });

  it("changes when a workout is completed or a set of a completed workout is edited or deleted, with the stats following", () => {
    const { db, ctx, w, set } = world();
    const k0 = completedStatsKey(db);
    expect(getStatsMap(db).size).toBe(0);
    completeWorkout(ctx, w.id, 100);
    const k1 = completedStatsKey(db);
    expect(k1).not.toBe(k0);
    expect(getStatsMap(db).get(E)?.maxWeight).toBe("60");
    updateSet(ctx, set.id, { weight: 70 });
    const k2 = completedStatsKey(db);
    expect(k2).not.toBe(k1);
    expect(getStatsMap(db).get(E)?.maxWeight).toBe("70");
    deleteSet(ctx, set.id);
    expect(completedStatsKey(db)).not.toBe(k2);
    expect([...getStatsMap(db).values()]).toEqual(getAllStats(db));
  });
});
