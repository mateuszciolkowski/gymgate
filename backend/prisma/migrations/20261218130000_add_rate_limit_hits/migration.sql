-- Shared counters for the auth rate limiters (issue #344). Additive: one new table, server-only
-- (no sync trigger, not part of /api/sync/pull). Rows expire by "resetAt" and are cleaned up lazily.
--
-- Rollback:
--   DROP TABLE "rate_limit_hits";

CREATE TABLE "rate_limit_hits" (
    "key" TEXT NOT NULL,
    "hits" INTEGER NOT NULL,
    "resetAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rate_limit_hits_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "rate_limit_hits_resetAt_idx" ON "rate_limit_hits"("resetAt");
