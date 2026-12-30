import { getProfile, saveProfile } from "@/db/repositories";
import { syncState } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx } from "@/db/types";
import type { HintChange } from "@/domain/hintSettings";
import { operationSchema } from "@/sync/wireFixture";
import { loadProgressionSettings, saveExerciseSets, saveExerciseSuggests, saveProgressionSettings, setHintListener, setProgressionStore } from "./progressionStore";
import { adoptHints, sendHints } from "./syncHints";

/** Hint settings on the account (#592, ADR 149). */
describe("hint settings of the account", () => {
  const data = new Map<string, string>();
  let ctx: Ctx;
  const ops = () => outboxOps(ctx.db).filter((o) => o.type === "profile.setHintSettings");
  const pulled = (hintSettings: HintChange | null) => {
    ctx.db.insert(syncState).values({ id: 1, cursor: "1" }).onConflictDoUpdate({ target: syncState.id, set: { cursor: "1" } }).run();
    saveProfile(ctx.db, { ...getProfile(ctx.db)!, hintSettings });
  };
  const change = (next: object) => saveProgressionSettings({ ...loadProgressionSettings(), ...next });
  beforeEach(() => {
    data.clear();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    ctx = setupWorld().ctx;
  });
  afterEach(() => {
    setHintListener(null);
    setProgressionStore(null);
  });

  it("an account without settings takes this device's, once, after a finished pull", () => {
    data.set("progression", JSON.stringify({ enabled: true, muted: ["bench"] }));
    expect(adoptHints(ctx)).toBe(false);
    pulled(null);
    expect(adoptHints(ctx)).toBe(true);
    expect(adoptHints(ctx)).toBe(false);
    expect(ops()).toMatchObject([{ hintSettings: { enabled: true, muted: { bench: true } } }]);
    expect(operationSchema.safeParse({ ...ops()[0], id: "7b0e8a52-3f0c-4c7e-9a55-0d6c7c1b2a11" }).error).toBeUndefined();
  });

  it("the account's settings win over the ones kept here before", () => {
    data.set("progression", JSON.stringify({ enabled: false, pace: "sure" }));
    pulled({ enabled: true, pace: "often" });
    expect(adoptHints(ctx)).toBe(false);
    expect(loadProgressionSettings()).toMatchObject({ enabled: true, pace: "often" });
  });

  it("a later change sends only what changed", () => {
    pulled({ enabled: true });
    adoptHints(ctx);
    setHintListener(() => void sendHints(ctx));
    saveExerciseSets("squat", 5);
    saveExerciseSuggests("bench", false);
    expect(ops().map((o) => o.hintSettings)).toEqual([{ sets: { squat: 5 } }, { muted: { bench: true } }]);
    expect(getProfile(ctx.db)?.hintSettings).toEqual({ enabled: true, sets: { squat: 5 }, muted: { bench: true } });
  });

  it("a change made before the first pull waits, then goes on top of the account's", () => {
    change({ pace: "often" });
    expect(sendHints(ctx)).toBe(false);
    pulled({ enabled: true });
    expect(adoptHints(ctx)).toBe(true);
    expect(loadProgressionSettings()).toMatchObject({ enabled: true, pace: "often" });
    expect(ops().map((o) => o.hintSettings)).toEqual([{ pace: "often" }]);
  });

  it("another account on this device does not get them", () => {
    pulled(null);
    adoptHints(ctx);
    change({ enabled: true });
    data.set("progression:owner", "someone-else");
    expect(adoptHints(ctx)).toBe(false);
    expect(loadProgressionSettings().enabled).toBe(false);
    expect(ops()).toEqual([]);
  });
});
