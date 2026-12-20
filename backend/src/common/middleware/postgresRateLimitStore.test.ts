import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw, executeRaw } = vi.hoisted(() => ({ queryRaw: vi.fn(), executeRaw: vi.fn() }));
vi.mock("../../config/database.js", () => ({ default: { $queryRaw: queryRaw, $executeRaw: executeRaw } }));

import { PostgresRateLimitStore } from "./postgresRateLimitStore.js";

const hashed = (prefix: string, key: string) => `${prefix}${createHash("sha256").update(key).digest("hex")}`;
const sqlOf = (call: unknown[]) => (call[0] as TemplateStringsArray).join("?");

describe("PostgresRateLimitStore", () => {
  beforeEach(() => {
    queryRaw.mockReset();
    executeRaw.mockReset().mockResolvedValue(0);
  });

  it("increment: one parameterized upsert with the prefixed, hashed key and the window", async () => {
    const resetAt = new Date("2026-12-18T12:00:00Z");
    queryRaw.mockResolvedValue([{ hits: 3, resetAt }]);
    const store = new PostgresRateLimitStore("auth:");
    store.init({ windowMs: 900_000 } as never);

    const res = await store.increment("1.2.3.4");

    expect(res).toEqual({ totalHits: 3, resetTime: resetAt });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const call = queryRaw.mock.calls[0]!;
    expect(sqlOf(call)).toContain("ON CONFLICT");
    expect(call.slice(1)).toContain(hashed("auth:", "1.2.3.4"));
    expect(JSON.stringify(call.slice(1))).not.toContain("1.2.3.4");
    expect(call.slice(1)).toContain(900_000);
    expect(call.slice(1).every((v) => typeof v !== "string" || v === hashed("auth:", "1.2.3.4"))).toBe(true);
  });

  it("increment: rejects (so passOnStoreError can fail open) when the DB fails", async () => {
    queryRaw.mockRejectedValue(new Error("db down"));
    await expect(new PostgresRateLimitStore("x:").increment("k")).rejects.toThrow("db down");
  });

  it("increment: cleans up expired rows at most once per interval, never throwing", async () => {
    queryRaw.mockResolvedValue([{ hits: 1, resetAt: new Date() }]);
    executeRaw.mockRejectedValue(new Error("cleanup failed"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = new PostgresRateLimitStore("x:");
    await store.increment("a");
    await store.increment("b");
    await Promise.resolve();
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(sqlOf(executeRaw.mock.calls[0]!)).toContain("DELETE");
  });

  it("get: undefined without a live row, info with one", async () => {
    const store = new PostgresRateLimitStore("x:");
    queryRaw.mockResolvedValueOnce([]);
    expect(await store.get("k")).toBeUndefined();
    const resetAt = new Date();
    queryRaw.mockResolvedValueOnce([{ hits: 2, resetAt }]);
    expect(await store.get("k")).toEqual({ totalHits: 2, resetTime: resetAt });
  });

  it("decrement and resetKey use the prefixed, hashed key", async () => {
    const store = new PostgresRateLimitStore("email:");
    await store.decrement("a@b.pl");
    await store.resetKey("a@b.pl");
    expect(executeRaw.mock.calls[0]!.slice(1)).toContain(hashed("email:", "a@b.pl"));
    expect(executeRaw.mock.calls[1]!.slice(1)).toContain(hashed("email:", "a@b.pl"));
    expect(sqlOf(executeRaw.mock.calls[1]!)).toContain("DELETE");
  });
});
