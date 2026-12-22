-- Coach and trainee (ADR 074). Additive: two new empty tables, no change to existing tables or rows.
-- Neither table is synced (read over REST), so no trigger is needed. Plan changes a coach makes reach the sync log
-- through the existing triggers of workout_plans, workout_plan_items and users.
--
-- Rollback:
--   DROP TABLE "coach_plan_notices";
--   DROP TABLE "coach_links";

CREATE TABLE "coach_links" (
    "id" TEXT NOT NULL,
    "coachUserId" TEXT NOT NULL,
    "clientUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "codeHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "coach_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "coach_plan_notices" (
    "id" TEXT NOT NULL,
    "clientUserId" TEXT NOT NULL,
    "coachUserId" TEXT,
    "coachName" TEXT NOT NULL,
    "planKey" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "version" INTEGER,
    "changes" JSONB NOT NULL,
    "activePlanName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "coach_plan_notices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "coach_links_codeHash_key" ON "coach_links"("codeHash");
CREATE INDEX "coach_links_coachUserId_status_idx" ON "coach_links"("coachUserId", "status");
CREATE INDEX "coach_links_clientUserId_status_idx" ON "coach_links"("clientUserId", "status");
-- One coach per person, also when two invitations are accepted at once.
CREATE UNIQUE INDEX "coach_links_one_active_coach" ON "coach_links"("clientUserId") WHERE "status" = 'ACTIVE';
CREATE INDEX "coach_plan_notices_clientUserId_createdAt_idx" ON "coach_plan_notices"("clientUserId", "createdAt");

ALTER TABLE "coach_links" ADD CONSTRAINT "coach_links_coachUserId_fkey" FOREIGN KEY ("coachUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coach_links" ADD CONSTRAINT "coach_links_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coach_plan_notices" ADD CONSTRAINT "coach_plan_notices_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coach_plan_notices" ADD CONSTRAINT "coach_plan_notices_coachUserId_fkey" FOREIGN KEY ("coachUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
