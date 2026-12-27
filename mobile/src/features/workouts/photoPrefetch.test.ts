import { eq } from "drizzle-orm";
import { addItem, createPlan, createWorkout, setActivePlan, setPlanFavorite } from "@/db/repositories";
import { exercises } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import { createPhotoPrefetcher, offlinePhotoUrls } from "./photoPrefetch";

const BASE = "https://api.test";

function world() {
  const w = setupWorld();
  for (const id of ["bench", "squat", "row"]) {
    seedExercise(w.db, id, id);
    w.db
      .update(exercises)
      .set({ photos: [{ id: `${id}-1`, photoStage: "START", photoUrl: `${id}.jpg` }] })
      .where(eq(exercises.id, id))
      .run();
  }
  return w;
}

describe("offline exercise photos (#143)", () => {
  it("lists the photos of favourite plans and of the active workout, not of other plans", () => {
    const { db, ctx } = world();
    const fav = createPlan(ctx, { name: "Ulubiony", exerciseIds: ["bench", "squat"], isPublic: false });
    createPlan(ctx, { name: "Inny", exerciseIds: ["row"], isPublic: false });
    expect(offlinePhotoUrls(db, BASE)).toEqual([]);

    setPlanFavorite(ctx, fav.id, true);
    expect(offlinePhotoUrls(db, BASE)).toEqual([`${BASE}/uploads/bench.jpg`, `${BASE}/uploads/squat.jpg`]);

    const w = createWorkout(ctx);
    addItem(ctx, w.id, "row");
    expect(offlinePhotoUrls(db, BASE)[0]).toBe(`${BASE}/uploads/row.jpg`);
  });

  it("lists the photos of the active plan, also when it is not a favourite", () => {
    const { db, ctx } = world();
    const plan = createPlan(ctx, { name: "Aktywny", exerciseIds: ["row"], isPublic: false });
    createPlan(ctx, { name: "Inny", exerciseIds: ["bench"], isPublic: false });
    setActivePlan(ctx, plan.id);
    expect(offlinePhotoUrls(db, BASE)).toEqual([`${BASE}/uploads/row.jpg`]);
  });

  it("prefetches each photo once per run and tries a failed batch again", async () => {
    const { db, ctx } = world();
    const fav = createPlan(ctx, { name: "Ulubiony", exerciseIds: ["bench"], isPublic: false });
    setPlanFavorite(ctx, fav.id, true);
    const prefetch = jest.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const run = createPhotoPrefetcher(prefetch);

    await run(db);
    await run(db);
    await run(db);
    expect(prefetch).toHaveBeenCalledTimes(2);
    expect(prefetch.mock.calls[0]?.[0]).toHaveLength(1);
  });
});
