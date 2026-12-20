import { createHash } from "node:crypto";
import type { ClientRateLimitInfo, IncrementResponse, Options, Store } from "express-rate-limit";
import prisma from "../../config/database.js";

type Row = { hits: number; resetAt: Date };

/** Expired rows older than this are deleted by the opportunistic cleanup. */
const CLEANUP_GRACE_MS = 60 * 60 * 1000;
/** At most one cleanup per instance per this interval. */
const CLEANUP_EVERY_MS = 10 * 60 * 1000;

/**
 * express-rate-limit store backed by Postgres (table `rate_limit_hits`), so the counters are shared
 * by every serverless instance (issue #344). One atomic upsert per hit. Keys are prefixed per limiter.
 * Server-only data: it is not part of the sync log. Pair with `passOnStoreError: true` (fail open).
 */
export class PostgresRateLimitStore implements Store {
  readonly localKeys = false;
  readonly prefix: string;
  private windowMs = 60 * 1000;
  private lastCleanup = 0;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  /** The client key (IP or e-mail) is stored hashed: the table must not keep addresses after the window. */
  private k(key: string): string {
    return `${this.prefix}${createHash("sha256").update(key).digest("hex")}`;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const rows = await prisma.$queryRaw<Row[]>`
      INSERT INTO "rate_limit_hits" ("key", "hits", "resetAt")
      VALUES (${this.k(key)}, 1, now() + (${this.windowMs}::int * interval '1 millisecond'))
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "rate_limit_hits"."resetAt" <= now() THEN 1 ELSE "rate_limit_hits"."hits" + 1 END,
        "resetAt" = CASE WHEN "rate_limit_hits"."resetAt" <= now()
          THEN now() + (${this.windowMs}::int * interval '1 millisecond')
          ELSE "rate_limit_hits"."resetAt" END
      RETURNING "hits", "resetAt"`;
    this.maybeCleanup();
    const row = rows[0];
    if (!row) throw new Error("rate_limit_hits upsert returned no row");
    return { totalHits: row.hits, resetTime: row.resetAt };
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const rows = await prisma.$queryRaw<Row[]>`
      SELECT "hits", "resetAt" FROM "rate_limit_hits" WHERE "key" = ${this.k(key)} AND "resetAt" > now()`;
    const row = rows[0];
    return row ? { totalHits: row.hits, resetTime: row.resetAt } : undefined;
  }

  async decrement(key: string): Promise<void> {
    await prisma.$executeRaw`
      UPDATE "rate_limit_hits" SET "hits" = GREATEST("hits" - 1, 0)
      WHERE "key" = ${this.k(key)} AND "resetAt" > now()`;
  }

  async resetKey(key: string): Promise<void> {
    await prisma.$executeRaw`DELETE FROM "rate_limit_hits" WHERE "key" = ${this.k(key)}`;
  }

  /** Deletes long-expired rows of this limiter, at most once per interval; never throws. */
  private maybeCleanup(): void {
    const now = Date.now();
    if (now - this.lastCleanup < CLEANUP_EVERY_MS) return;
    this.lastCleanup = now;
    void prisma
      .$executeRaw`DELETE FROM "rate_limit_hits"
        WHERE "key" LIKE ${`${this.prefix}%`} AND "resetAt" < now() - (${CLEANUP_GRACE_MS}::int * interval '1 millisecond')`
      .catch((err: unknown) => console.warn("rate limit cleanup failed:", err));
  }
}
