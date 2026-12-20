import { addItem, addSet, createPlan, createWorkout, deleteExercise, deleteItem, getExercise, getPlan, updatePlan, updateSet } from "../db/repositories";
import { outbox, workoutItems, workouts } from "../db/schema";
import { seedExercise, setupWorld } from "../db/testing";
import { describeIssue, discardIssue, discardNeedsResync, groupIssues, listOpenIssues, openIssueCount, retryIssue } from "./issues";
import { markApplied, markRejected, nextBatch } from "./outbox";

const at = "2026-01-01T12:00:00.000Z";

describe("sync issues", () => {
  it("discard with no server version deletes the local record (cascade) and the unsent ops of its items and sets; other records' ops stay", () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "ex", "E");
    const w = createWorkout(ctx);
    const kept = addItem(ctx, w.id, "ex");
    const set = addSet(ctx, kept.id, { weight: 50, repetitions: 5 });
    updateSet(ctx, set.id, { repetitions: 6 });
    const removed = addItem(ctx, w.id, "ex");
    addSet(ctx, removed.id, { weight: 40, repetitions: 8 });
    deleteItem(ctx, removed.id); // its rows are gone locally, its ops are found through the payload
    const other = createWorkout(ctx);
    addItem(ctx, other.id, "ex");
    const [create] = nextBatch(db);
    markRejected(db, create!.opId, { code: "stale_start", error: "too old" }, at);
    expect(openIssueCount(db)).toBe(1);
    discardIssue(db, listOpenIssues(db)[0]!.id);
    expect(db.select().from(workouts).all().map((r) => r.id)).toEqual([other.id]);
    expect(openIssueCount(db)).toBe(0);
    expect(db.select().from(outbox).all().map((o) => `${o.type}:${o.entityId}`)).toEqual([`workout.create:${other.id}`, expect.stringMatching(/^item\.add:/)]);
  });

  it("discard with a server version restores it, dropping the local edit", () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "ex", "E");
    seedExercise(db, "ex2", "E2");
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["ex"], isPublic: false });
    updatePlan(ctx, plan.id, { name: "Plan B", exerciseIds: ["ex", "ex2"] });
    const [created, update] = nextBatch(db);
    markApplied(db, [created!.opId]); // already on the server
    const server = { id: plan.id, name: "Plan A", shortName: null, creatorUserId: "u1", isPublic: false, createdAt: at, updatedAt: at, items: [{ id: "pi", planId: plan.id, exerciseId: "ex", orderInPlan: 1 }] };
    markRejected(db, update.opId, { code: "conflict", error: "Nazwa zajęta", current: server }, at);
    discardIssue(db, listOpenIssues(db)[0]!.id);
    const restored = getPlan(db, plan.id)!;
    expect(restored.name).toBe("Plan A");
    expect(restored.items.map((i) => i.exerciseId)).toEqual(["ex"]);
    expect(nextBatch(db)).toHaveLength(0);
  });

  it("retry after edit queues the op again under a new opId with the patch merged", () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "ex", "E");
    const plan = createPlan(ctx, { name: "Zajęta", exerciseIds: ["ex"], isPublic: false });
    const [create] = nextBatch(db);
    markRejected(db, create!.opId, { code: "conflict", error: "Nazwa zajęta", current: null }, at);
    retryIssue(ctx, listOpenIssues(db)[0]!.id, { name: "Wolna" });
    const [again] = nextBatch(db);
    expect(again!.opId).not.toBe(create!.opId);
    expect(JSON.parse(again!.payload)).toMatchObject({ type: "plan.create", id: plan.id, name: "Wolna" });
    expect(openIssueCount(db)).toBe(0);
    expect(db.select().from(outbox).all()).toHaveLength(1);
  });

  it("a rejected exercise.delete (used by other users) shows the server reason, discard restores the exercise and asks for a resync", () => {
    const { db, ctx } = setupWorld({ isAdmin: true });
    seedExercise(db, "ex", "Wyciskanie");
    const w = createWorkout(ctx);
    addItem(ctx, w.id, "ex");
    const [create, add] = nextBatch(db);
    markApplied(db, [create!.opId, add!.opId]);
    deleteExercise(ctx, "ex");
    expect(db.select().from(workoutItems).all()).toHaveLength(0); // local cascade
    const [del] = nextBatch(db);
    const server = { id: "ex", name: "Wyciskanie", muscleGroups: ["CHEST"], description: null, creatorUserId: null, photos: [], createdAt: at, updatedAt: at };
    const reason = "Nie można usunąć ćwiczenia: używają go treningi lub plany innych użytkowników";
    markRejected(db, del!.opId, { code: "conflict", error: reason, current: server }, at);
    const [issue] = listOpenIssues(db);
    const [group] = groupIssues([issue!]);
    expect(group).toMatchObject({ kind: "single", subject: "exercise", message: reason });
    expect(describeIssue(issue!)).toBe("Usunięcie ćwiczenia");
    expect(discardNeedsResync(issue!)).toBe(true);
    discardIssue(db, issue!.id);
    expect(getExercise(db, "ex")?.name).toBe("Wyciskanie");
    expect(nextBatch(db)).toHaveLength(0);
  });
});

describe("groupIssues", () => {
  const issue = (entity: string, code: string, current: string | null, n: number) =>
    ({ id: n, opId: `o${n}`, type: "x", entity, entityId: "e", payload: "{}", code, error: `err${n}`, current, status: "open", createdAt: "" }) as never;

  it("collapses not_found rejections of deleted records into one message per subject", () => {
    const groups = groupIssues([issue("set", "not_found", null, 1), issue("item", "not_found", null, 2), issue("set", "not_found", null, 3), issue("plan", "conflict", "{}", 4)]);
    expect(groups).toHaveLength(2);
    const del = groups.find((g) => g.kind === "parentDeleted")!;
    expect(del.subject).toBe("workout");
    expect(del.issues).toHaveLength(3);
    expect(del.message).toBe("Trening został usunięty na innym urządzeniu; 3 niewysłane zmiany pominięto");
    expect(groups.find((g) => g.kind === "single")!.message).toBe("err4");
  });

  it("shows English server texts stored before the backend spoke Polish in Polish", () => {
    const old = { ...(issue("plan", "forbidden", "{}", 5) as object), error: "You can only edit your own plans" } as never;
    expect(groupIssues([old])[0]!.message).toBe("Możesz edytować tylko własne plany");
  });

  it("tells the weekly goals apart from the default gym on the shared profile entity", () => {
    const goals = { ...(issue("profile", "not_found", null, 6) as object), type: "profile.setWeeklyGoals" } as never;
    const gym = { ...(issue("profile", "not_found", null, 7) as object), type: "profile.setDefaultGym" } as never;
    const groups = groupIssues([goals, gym]);
    expect(groups.map((g) => g.subject).sort()).toEqual(["gym", "profile"]);
    expect(groups.find((g) => g.subject === "profile")!.message).not.toContain("Siłownia");
  });
});

describe("describeIssue", () => {
  it("names action and object like the PWA banner", () => {
    expect(describeIssue({ type: "plan.update", entity: "plan" })).toBe("Aktualizacja planu");
    expect(describeIssue({ type: "set.add", entity: "set" })).toBe("Zapisanie serii");
    expect(describeIssue({ type: "item.delete", entity: "item" })).toBe("Usunięcie ćwiczenia w treningu");
    expect(describeIssue({ type: "workout.complete", entity: "workout" })).toBe("Zapisanie treningu");
    expect(describeIssue({ type: "profile.setWeeklyGoals", entity: "profile" })).toBe("Zapisanie celu tygodniowego");
    expect(describeIssue({ type: "profile.setDefaultGym", entity: "profile" })).toBe("Zapisanie siłowni domyślnej");
    expect(describeIssue({ type: "profile.setBodyWeight", entity: "profile" })).toBe("Zapisanie wagi ciała");
  });
});
