import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDb } from "../../test/db.js";
import { PostgresRateLimitStore } from "./postgresRateLimitStore.js";

describe("PostgresRateLimitStore (Postgres)", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("counts hits per key, shares them between store instances and restarts after the window", async () => {
    const a = new PostgresRateLimitStore("auth:");
    const b = new PostgresRateLimitStore("auth:"); // another serverless instance
    a.init({ windowMs: 60_000 } as never);
    b.init({ windowMs: 60_000 } as never);

    expect((await a.increment("ip")).totalHits).toBe(1);
    expect((await b.increment("ip")).totalHits).toBe(2);
    expect((await a.increment("other")).totalHits).toBe(1);
    expect((await a.get("ip"))?.totalHits).toBe(2);

    // Keys are stored hashed: the raw client key never reaches the table.
    const key = `auth:${createHash("sha256").update("ip").digest("hex")}`;
    expect(await prisma.$queryRaw`SELECT "key" FROM "rate_limit_hits" WHERE "key" = 'auth:ip'`).toEqual([]);
    await prisma.$executeRaw`UPDATE "rate_limit_hits" SET "resetAt" = now() - interval '1 second' WHERE "key" = ${key}`;
    expect((await a.increment("ip")).totalHits).toBe(1);

    await a.decrement("ip");
    expect((await a.get("ip"))?.totalHits).toBe(0);
    await a.resetKey("ip");
    expect(await a.get("ip")).toBeUndefined();
  });

  it("is atomic under concurrent increments", async () => {
    const s = new PostgresRateLimitStore("c:");
    s.init({ windowMs: 60_000 } as never);
    await Promise.all(Array.from({ length: 20 }, () => s.increment("k")));
    expect((await s.get("k"))?.totalHits).toBe(20);
  });
});
