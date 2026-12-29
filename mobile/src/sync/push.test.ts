import { eq } from "drizzle-orm";
import { NetworkError, HttpError } from "../api/errors";
import { syncIssues, workouts } from "../db/schema";
import { setupWorld } from "../db/testing";
import { createWorkout, updateWorkout } from "../db/repositories";
import { getClockOffset } from "./clock";
import { enqueue, nextBatch, pendingCount } from "./outbox";
import { MAX_BATCH_BYTES, PARK_AFTER_ATTEMPTS, PARKED_CODE, parkStuckOp, pushAll, PushFailedError } from "./push";
import { fakeApi, ok, pushData } from "./testApi";

const now = () => "2026-01-01T12:00:00.000Z";
const op = (n: number) => ({ opId: `op${n}`, type: "workout.delete", at: "2026-01-01T10:00:00.000Z", entity: "workout" as const, entityId: `w${n}`, fields: { id: `w${n}` } });
const queue = (db: ReturnType<typeof setupWorld>["db"], n: number) => {
  for (let i = 1; i <= n; i++) db.transaction((tx) => enqueue(tx, op(i)));
};

describe("pushAll", () => {
  it("sends batches of at most 100 in seq order with the deviceId until the outbox is empty", async () => {
    const { db } = setupWorld();
    queue(db, 230);
    const api = fakeApi((c) => pushData((c.body as { ops: Array<{ opId: string }> }).ops.map((o) => ok(o.opId))));
    const out = await pushAll({ db, api, deviceId: "dev-1", now });
    expect(out.sent).toBe(230);
    const bodies = api.calls.map((c) => c.body as { deviceId: string; ops: Array<{ opId: string }> });
    expect(bodies.map((b) => b.ops.length)).toEqual([100, 100, 30]);
    expect(bodies.every((b) => b.deviceId === "dev-1")).toBe(true);
    expect(bodies[0]!.ops[0]).toEqual({ opId: "op1", type: "workout.delete", at: "2026-01-01T10:00:00.000Z", id: "w1" });
    expect(bodies[1]!.ops[0]!.opId).toBe("op101");
    expect(pendingCount(db)).toBe(0);
  });

  it("removes applied, duplicate and superseded ops; rejected ones become issues and do not block the rest", async () => {
    const { db } = setupWorld();
    queue(db, 4);
    const api = fakeApi(() =>
      pushData([
        { opId: "op1", status: "applied" },
        { opId: "op2", status: "duplicate" },
        { opId: "op3", status: "superseded", current: null },
        { opId: "op4", status: "rejected", code: "conflict", error: "Nazwa zajęta", current: { id: "w4" } },
      ]),
    );
    const out = await pushAll({ db, api, deviceId: "d", now });
    expect(out.rejected).toBe(1);
    expect(nextBatch(db)).toHaveLength(0);
    const issues = db.select().from(syncIssues).all();
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ opId: "op4", code: "conflict", error: "Nazwa zajęta", status: "open", createdAt: now() });
    expect(JSON.parse(issues[0]!.current!)).toEqual({ id: "w4" });
  });

  it.each([
    ["a Wi-Fi login page answered instead of the server", async () => "<html>Zaloguj do Wi-Fi</html>"],
    ["the hosting's own 404", async () => { throw new HttpError(404, "HTTP 404", "404 page not found"); }],
    ["no connection", async () => { throw new NetworkError("Network request failed"); }],
  ])("keeps every operation when %s (ADR 124)", async (_name, answer) => {
    const { db } = setupWorld();
    queue(db, 3);
    const api = { get: answer, post: answer } as never;
    await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toThrow();
    expect(nextBatch(db).map((r) => r.opId)).toEqual(["op1", "op2", "op3"]);
    expect(db.select().from(syncIssues).all()).toHaveLength(0);
  });

  it("stores an English rejection text of an older server as Polish", async () => {
    const { db } = setupWorld();
    queue(db, 1);
    const api = fakeApi(() => pushData([{ opId: "op1", status: "rejected", code: "not_found", error: "Plan not found" }]));
    await pushAll({ db, api, deviceId: "d", now });
    expect(db.select().from(syncIssues).all()[0]).toMatchObject({ code: "not_found", error: "Nie znaleziono planu" });
  });

  it("superseded: the server version comes back unless another unsent op owns the record", async () => {
    const { db, ctx } = setupWorld();
    const w = createWorkout(ctx, { workoutName: "local" });
    updateWorkout(ctx, w.id, { workoutName: "newer local" });
    const [create, update] = nextBatch(db);
    const server = { ...w, workoutName: "server", items: [] };
    const api = fakeApi(() =>
      pushData([
        { opId: create!.opId, status: "applied" },
        { opId: update!.opId, status: "superseded", current: server },
      ]),
    );
    await pushAll({ db, api, deviceId: "d", now });
    expect(db.select().from(workouts).where(eq(workouts.id, w.id)).get()?.workoutName).toBe("server");
  });

  it("transient failure keeps the whole batch and resends the same opIds; clock offset is recorded", async () => {
    const { db } = setupWorld();
    queue(db, 3);
    let fail = 2;
    const api = fakeApi((c) => {
      if (fail-- > 0) throw fail === 1 ? new NetworkError("down") : new HttpError(503, "busy", null);
      return pushData((c.body as { ops: Array<{ opId: string }> }).ops.map((o) => ok(o.opId)));
    });
    await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toBeInstanceOf(NetworkError);
    await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toBeInstanceOf(HttpError);
    expect(pendingCount(db)).toBe(3);
    await pushAll({ db, api, deviceId: "d", now });
    const ids = api.calls.map((c) => (c.body as { ops: Array<{ opId: string }> }).ops.map((o) => o.opId));
    expect(ids[0]).toEqual(ids[1]);
    expect(ids[1]).toEqual(ids[2]);
    expect(nextBatch(db)).toHaveLength(0);
    expect(getClockOffset(db)).not.toBe(0);
  });

  it("connection-type failures count no attempts (the batch is never halved for being offline)", async () => {
    const { db } = setupWorld();
    queue(db, 2);
    const api = fakeApi(() => { throw new HttpError(503, "busy", null); });
    await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toBeInstanceOf(HttpError);
    expect(nextBatch(db).map((r) => r.attempts)).toEqual([0, 0]);
  });

  it("a 413 halves the batch down to single operations; only the operation that still fails stays, as PushFailedError", async () => {
    const { db } = setupWorld();
    queue(db, 8);
    const sizes: number[] = [];
    const api = fakeApi((c) => {
      const ops = (c.body as { ops: Array<{ opId: string }> }).ops;
      sizes.push(ops.length);
      if (ops.some((o) => o.opId === "op3")) throw new HttpError(413, "Payload too large", null);
      return pushData(ops.map((o) => ok(o.opId)));
    });
    await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toBeInstanceOf(PushFailedError);
    expect(sizes.slice(0, 6)).toEqual([8, 8, 8, 8, 6, 3]); // 100, 50, 25, 12 still cover all 8; then 6, 3
    expect(nextBatch(db)[0]!.opId).toBe("op3"); // op1 and op2 went through once the batch was small enough
    const refused = new PushFailedError(new HttpError(413, "Payload too large", null));
    expect(parkStuckOp(db, refused, now())).toBe(false); // not yet: it has failed alone only once
    for (let i = 1; i < PARK_AFTER_ATTEMPTS; i++) await expect(pushAll({ db, api, deviceId: "d", now })).rejects.toBeInstanceOf(PushFailedError);
    expect(parkStuckOp(db, refused, now())).toBe(true);
    const issue = db.select().from(syncIssues).get()!;
    expect(issue).toMatchObject({ opId: "op3", code: PARKED_CODE, status: "open" });
    expect(issue.error).toContain("Serwer nie przyjął tej zmiany");
    await pushAll({ db, api, deviceId: "d", now }); // the rest is no longer blocked
    expect(pendingCount(db)).toBe(0);
  });

  it("a 500 (or a response without results) on a single operation is never parked, however many attempts", async () => {
    const { db } = setupWorld();
    queue(db, 3);
    let mode: "500" | "empty" = "500";
    const api = fakeApi(() => {
      if (mode === "500") throw new HttpError(500, "boom", null);
      return pushData([]);
    });
    for (let i = 0; i < 40; i++) {
      mode = i % 2 ? "empty" : "500";
      const error = await pushAll({ db, api, deviceId: "d", now }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(PushFailedError);
      expect(parkStuckOp(db, error as PushFailedError, now())).toBe(false);
    }
    expect((api.calls.at(-1)!.body as { ops: unknown[] }).ops).toHaveLength(1); // still halved, to isolate a bad operation
    expect(nextBatch(db).map((r) => r.opId)).toEqual(["op1", "op2", "op3"]); // all still queued, the same one first
    expect(db.select().from(syncIssues).all()).toHaveLength(0);
  });

  it("caps a batch by serialized size, well under the server's 100 kB body limit", async () => {
    const { db } = setupWorld();
    for (let i = 1; i <= 5; i++) db.transaction((tx) => enqueue(tx, { ...op(i), fields: { id: `w${i}`, workoutNotes: "ż".repeat(12_000) } }));
    const bodies: string[] = [];
    const api = fakeApi((c) => {
      bodies.push(JSON.stringify(c.body));
      return pushData((c.body as { ops: Array<{ opId: string }> }).ops.map((o) => ok(o.opId)));
    });
    await pushAll({ db, api, deviceId: "d", now });
    expect(bodies.length).toBeGreaterThan(1);
    for (const b of bodies) expect(Buffer.byteLength(b)).toBeLessThanOrEqual(MAX_BATCH_BYTES + 200);
    expect(pendingCount(db)).toBe(0);
  });

  it("fails loudly when the server answers without results for the sent ops (no endless loop)", async () => {
    const { db } = setupWorld();
    queue(db, 1);
    await expect(pushAll({ db, api: fakeApi(() => pushData([])), deviceId: "d", now })).rejects.toThrow(/no results/);
    expect(pendingCount(db)).toBe(1);
  });
});
