import { createPlan, getProfile, getWorkout, listPlans, setActivePlan } from "@/db/repositories";
import { planItems, plans } from "@/db/schema";
import { outboxOps, seedExercise, setupWorld } from "@/db/testing";
import type { Ctx } from "@/db/types";
import { copyBuiltInPlan, startFromPlan } from "./startFromPlan";

const AT = "2026-01-01T00:00:00.000Z";
const G = "bbbbbbbb-0000-4000-8000-000000000001";

/** The built-in FBW with days A and B. */
function seedStarter(ctx: Ctx) {
  for (const e of ["e1", "e2", "e3"]) seedExercise(ctx.db, e, e);
  for (const [i, d] of ["A", "B"].entries()) {
    ctx.db.insert(plans).values({ id: `b${d}`, name: `FBW Mężczyzna - Trening ${d}`, creatorUserId: null, isPublic: true, isFavorite: false, programId: G, programName: "FBW Mężczyzna", dayName: `Trening ${d}`, dayOrder: i, createdAt: AT, updatedAt: AT }).run();
    ctx.db.insert(planItems).values({ id: `pi${d}`, planId: `b${d}`, exerciseId: `e${i + 1}`, orderInPlan: 0 }).run();
  }
  return listPlans(ctx.db, "builtin", "").find((p) => p.id === "bA")!;
}

describe("startFromPlan (ADR 076, 083)", () => {
  it("the workout starts empty and linked to the plan (ADR 083)", () => {
    const { ctx } = setupWorld();
    seedExercise(ctx.db, "e1", "e1");
    const plan = createPlan(ctx, { name: "Klatka", exerciseIds: ["e1"], isPublic: false });
    const before = outboxOps(ctx.db).length;
    const w = getWorkout(ctx.db, startFromPlan(ctx, plan).id)!;
    expect([w.workoutPlanId, w.items]).toEqual([plan.id, []]);
    expect(outboxOps(ctx.db).slice(before).map((o) => o.type)).toEqual(["workout.create"]);
  });

  it("the starter copies every day of its plan into one plan, makes it active, and is reused next time", () => {
    const { ctx } = setupWorld();
    const template = seedStarter(ctx);
    const first = startFromPlan(ctx, template);
    const mine = () => listPlans(ctx.db, "mine", ctx.userId);
    expect(mine().map((p) => p.dayName).sort()).toEqual(["Trening A", "Trening B"]);
    expect(new Set(mine().map((p) => p.programId)).size).toBe(1);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(mine()[0]!.programId);
    expect(getWorkout(ctx.db, first.id)!.workoutPlanId).toBe(mine().find((p) => p.dayName === "Trening A")!.id);
    startFromPlan(ctx, template);
    expect(mine()).toHaveLength(2);
  });

  it("a plan fitted to the survey is saved with its exercises, beside an own plan of the same name (ADR 115)", () => {
    const { ctx } = setupWorld();
    const template = seedStarter(ctx);
    copyBuiltInPlan(ctx, template);
    const fitted = new Map([["bA", ["e1", "e3"]], ["bB", ["e2"]]]);
    const before = outboxOps(ctx.db).length;
    const first = copyBuiltInPlan(ctx, template, fitted);
    expect([first.programName, first.dayName, first.items.map((i) => i.exerciseId)]).toEqual(["FBW Mężczyzna (2)", "Trening A", ["e1", "e3"]]);
    expect(outboxOps(ctx.db).slice(before).map((o) => o.type)).toEqual(["plan.create", "plan.create"]);
    // Chosen again: the same plan, no third one.
    expect(copyBuiltInPlan(ctx, template, fitted).id).toBe(first.id);
    expect(listPlans(ctx.db, "mine", ctx.userId)).toHaveLength(4);
  });

  it("a copy missing a day gets only that day; another active plan stays active", () => {
    const { ctx } = setupWorld();
    const template = seedStarter(ctx);
    const own = createPlan(ctx, { name: "FBW Mężczyzna - Trening A", exerciseIds: ["e3"], isPublic: false, programId: "cccccccc-0000-4000-8000-000000000001", programName: "FBW Mężczyzna", dayName: "Trening A", dayOrder: 0 });
    const other = createPlan(ctx, { name: "Push", exerciseIds: ["e1"], isPublic: false });
    setActivePlan(ctx, other.id);
    const w = startFromPlan(ctx, template);
    expect(getWorkout(ctx.db, w.id)!.workoutPlanId).toBe(own.id);
    const days = listPlans(ctx.db, "mine", ctx.userId).filter((p) => p.programName === "FBW Mężczyzna");
    expect(days.map((p) => p.dayName).sort()).toEqual(["Trening A", "Trening B"]);
    expect(new Set(days.map((p) => p.programId)).size).toBe(1);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(other.id);
  });
});
