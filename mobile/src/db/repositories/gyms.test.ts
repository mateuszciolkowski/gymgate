import { eq } from "drizzle-orm";
import { gyms, outbox, workouts } from "../schema";
import { outboxOps, setupWorld } from "../testing";
import { operationSchema } from "../../sync/wireFixture";
import { applyPull } from "../../sync/apply";
import { emptyPull } from "../../sync/testApi";
import { createGym, createWorkout, deleteGym, getDefaultGym, getProfile, listGyms, recentGymIds, saveProfile, setDefaultGym, updateGym, updateWorkout } from ".";

const stamp = "2026-01-01T09:00:00.000Z";
const gym = (id: string, over: object = {}) => ({ id, name: `Gym ${id}`, street: null, city: null, latitude: null, longitude: null, creatorUserId: null, createdAt: stamp, updatedAt: stamp, ...over });
const pull = (over: object, deletes: Array<{ entity: "gym"; id: string }> = []) => emptyPull({ upserts: { ...emptyPull().upserts, ...over }, deletes });

describe("gyms (#249)", () => {
  it("a gym added offline is private, usable at once and sent before the workout that uses it", () => {
    const { db, ctx } = setupWorld();
    const g = createGym(ctx, { name: " Garaż ", city: "Radom" });
    const w = createWorkout(ctx, { gymId: g.id, gymName: g.name });
    expect(g).toMatchObject({ name: "Garaż", city: "Radom", creatorUserId: "u1" });
    expect(w).toMatchObject({ gymId: g.id, gymName: "Garaż" });
    const ops = outboxOps(db);
    expect(ops.map((o) => o.type)).toEqual(["gym.create", "workout.create"]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
  });

  it("only an admin adds a gym for everyone; a name is required", () => {
    expect(() => createGym(setupWorld().ctx, { name: "X", isGlobal: true })).toThrow("Brak uprawnień");
    expect(() => createGym(setupWorld().ctx, { name: "  " })).toThrow("Podaj nazwę");
    expect(createGym(setupWorld({ isAdmin: true }).ctx, { name: "X", isGlobal: true }).creatorUserId).toBeNull();
  });

  it("changes and deletes an own gym only; a new address drops the pin, workouts stay without the link", () => {
    const { db, ctx } = setupWorld();
    const own = createGym(ctx, { name: "Garaż", city: "Radom" });
    db.insert(gyms).values(gym("shared")).run();
    db.update(gyms).set({ latitude: 51, longitude: 21 }).run();
    setDefaultGym(ctx, own.id);
    const w = createWorkout(ctx, {});
    updateGym(ctx, own.id, { name: " Piwnica ", street: "", city: "Radom" });
    expect(listGyms(db).find((g) => g.id === own.id)).toMatchObject({ name: "Piwnica", latitude: 51 });
    updateGym(ctx, own.id, { name: "Piwnica", street: "Polna 2", city: "Radom" });
    expect(listGyms(db).find((g) => g.id === own.id)).toMatchObject({ street: "Polna 2", latitude: null, longitude: null });
    expect(() => updateGym(ctx, "shared", { name: "X", street: "", city: "" })).toThrow("tylko własne");
    expect(() => deleteGym(ctx, "shared")).toThrow("tylko własne");
    deleteGym(ctx, own.id);
    expect(getDefaultGym(db)).toBeNull();
    expect(db.select().from(workouts).where(eq(workouts.id, w.id)).get()).toMatchObject({ gymId: null, gymName: "Garaż" });
    for (const op of outboxOps(db).filter((o) => o.type !== "profile.setDefaultGym")) expect(operationSchema.safeParse(op).error).toBeUndefined();
  });

  it("a new workout gets the default gym unless another choice was made", () => {
    const { ctx, db } = setupWorld();
    const g = createGym(ctx, { name: "Dom" });
    setDefaultGym(ctx, g.id);
    expect(getDefaultGym(db)?.id).toBe(g.id);
    expect(createWorkout(ctx, {})).toMatchObject({ gymId: g.id, gymName: "Dom" });
    expect(createWorkout(ctx, { gymId: null })).toMatchObject({ gymId: null, gymName: null });
    expect(createWorkout(ctx, { gymName: "CityFit" })).toMatchObject({ gymId: null, gymName: "CityFit" });
    expect(outboxOps(db).find((o) => o.type === "profile.setDefaultGym")).toMatchObject({ id: "u1", gymId: g.id });
  });

  it("editing changes the link; recent gyms come newest first, each once", () => {
    const { ctx, db } = setupWorld();
    const [a, b] = [createGym(ctx, { name: "A" }), createGym(ctx, { name: "B" })];
    createWorkout(ctx, { gymId: a.id, gymName: "A", workoutDate: "2026-01-01T10:00:00.000Z" });
    const w = createWorkout(ctx, { gymId: a.id, gymName: "A", workoutDate: "2026-01-03T10:00:00.000Z" });
    updateWorkout(ctx, w.id, { gymId: b.id, gymName: "B" });
    expect(recentGymIds(db)).toEqual([b.id, a.id]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "workout.update", gymId: b.id, gymName: "B" });
  });

  it("pull: stores gyms, a snapshot drops vanished ones but not unsent ones, a delete clears the links", () => {
    const { ctx, db } = setupWorld();
    const own = createGym(ctx, { name: "Nowa" });
    applyPull(db, pull({ gyms: [gym("a"), gym("b")] }), { prune: "first" });
    applyPull(db, pull({ gyms: [gym("a")] }), { prune: "first" });
    expect(listGyms(db).map((g) => g.id).sort()).toEqual([own.id, "a"].sort());

    setDefaultGym(ctx, "a");
    const w = createWorkout(ctx, {});
    applyPull(db, pull({}, [{ entity: "gym", id: "a" }]));
    expect(getDefaultGym(db)).toBeNull();
    expect(db.select().from(workouts).where(eq(workouts.id, w.id)).get()).toMatchObject({ gymId: null, gymName: "Gym a" });
    expect(db.select().from(gyms).all()).toHaveLength(1);
  });

  it("pull: an unsent default gym wins; an older server or a login without the field keeps it", () => {
    const { ctx, db } = setupWorld();
    const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false };
    setDefaultGym(ctx, "a");
    applyPull(db, pull({ profile: { ...me, activeWorkoutId: null, defaultGymId: "b" } }));
    expect(getProfile(db)?.defaultGymId).toBe("a");
    db.delete(outbox).run();
    saveProfile(db, me);
    expect(getProfile(db)?.defaultGymId).toBe("a");
    applyPull(db, pull({ profile: { ...me, activeWorkoutId: null, defaultGymId: "b" } }));
    expect(getProfile(db)?.defaultGymId).toBe("b");
  });
});
