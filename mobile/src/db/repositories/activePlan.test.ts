import { outbox } from "../schema";
import { outboxOps, setupWorld } from "../testing";
import { operationSchema } from "../../sync/wireFixture";
import { applyPull } from "../../sync/apply";
import { emptyPull } from "../../sync/testApi";
import { getProfile, saveProfile, setActivePlan } from ".";

const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false, activeWorkoutId: null };
const pull = (activePlanKey?: string | null) => emptyPull({ upserts: { ...emptyPull().upserts, profile: { ...me, activePlanKey } } });

describe("active plan (ADR 067)", () => {
  it("setActivePlan stores the key and queues profile.setActivePlan in one go; null clears it", () => {
    const { ctx, db } = setupWorld();
    setActivePlan(ctx, "prog-1");
    expect(getProfile(db)?.activePlanKey).toBe("prog-1");
    setActivePlan(ctx, null);
    expect(getProfile(db)?.activePlanKey).toBeNull();
    const ops = outboxOps(db);
    expect(ops).toMatchObject([
      { type: "profile.setActivePlan", id: "u1", planKey: "prog-1" },
      { type: "profile.setActivePlan", id: "u1", planKey: null },
    ]);
    // The test account id is "u1"; the wire wants a uuid there.
    for (const op of ops) expect(operationSchema.safeParse({ ...op, id: "00000000-0000-4000-8000-000000000001" }).error).toBeUndefined();
  });

  it("pull copies activePlanKey; an unsent local choice wins; an older server or a login keeps it", () => {
    const { ctx, db } = setupWorld();
    applyPull(db, pull("server-plan"));
    expect(getProfile(db)?.activePlanKey).toBe("server-plan");
    setActivePlan(ctx, "mine");
    applyPull(db, pull("server-plan"));
    expect(getProfile(db)?.activePlanKey).toBe("mine");
    db.delete(outbox).run();
    applyPull(db, pull(undefined));
    saveProfile(db, me);
    expect(getProfile(db)?.activePlanKey).toBe("mine");
    applyPull(db, pull(null));
    expect(getProfile(db)?.activePlanKey).toBeNull();
  });
});
