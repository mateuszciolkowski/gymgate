import { getProfile, saveProfile } from "@/db/repositories";
import { syncState } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx } from "@/db/types";
import type { HintChange } from "@/domain/hintSettings";
import { operationSchema } from "@/sync/wireFixture";
import type { TrainingChange } from "@/domain/trainingSettings";
import { loadDeviceFlag, loadProgressionSettings, loadRestSeconds, saveRestEnabled, saveTraining, saveExerciseSets, saveExerciseSuggests, saveProgressionSettings, setHintListener, setProgressionStore } from "./progressionStore";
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

  describe("training settings (ADR 173)", () => {
    const sent = () => outboxOps(ctx.db).filter((o) => o.type === "profile.setTrainingSettings");
    const pulledTraining = (trainingSettings: TrainingChange | null) => {
      pulled(null);
      saveProfile(ctx.db, { ...getProfile(ctx.db)!, trainingSettings });
    };

    it("the account wins for its keys, this device adds the missing ones once", () => {
      data.set("gymgate-reserve", "1");
      data.set("gymgate-rest-seconds", "180");
      pulledTraining({ reserve: false });
      expect(adoptHints(ctx)).toBe(true);
      expect(loadDeviceFlag("gymgate-reserve")).toBe(false);
      expect(loadRestSeconds()).toBe(180);
      expect(sent().map((o) => o.trainingSettings)).toEqual([{ restSeconds: 180 }]);
      expect(operationSchema.safeParse({ ...sent()[0], id: "7b0e8a52-3f0c-4c7e-9a55-0d6c7c1b2a11" }).error).toBeUndefined();
      expect(getProfile(ctx.db)?.trainingSettings).toEqual({ reserve: false, restSeconds: 180 });
      expect(adoptHints(ctx)).toBe(false);
    });

    it("each change goes to the account", () => {
      pulledTraining(null);
      adoptHints(ctx);
      setHintListener(() => void sendHints(ctx));
      saveRestEnabled(true);
      saveTraining("plates", true);
      expect(sent().map((o) => o.trainingSettings)).toEqual([{ restEnabled: true }, { plates: true }]);
    });

    it("settings of another account are not sent", () => {
      data.set("progression:owner", "someone-else");
      data.set("gymgate-reserve", "1");
      pulledTraining(null);
      expect(adoptHints(ctx)).toBe(false);
      expect(loadDeviceFlag("gymgate-reserve")).toBe(false);
      expect(sent()).toEqual([]);
    });
  });
});
