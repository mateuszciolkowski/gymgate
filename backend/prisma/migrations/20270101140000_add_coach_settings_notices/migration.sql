-- Messages to a trainee about settings their coach changed (ADR 174). Additive: one new empty table, no change to
-- existing tables or rows. Not synced (read over REST), so no trigger is needed.
--
-- Rollback:
--   DROP TABLE "coach_settings_notices";

CREATE TABLE "coach_settings_notices" (
    "id" TEXT NOT NULL,
    "clientUserId" TEXT NOT NULL,
    "coachUserId" TEXT,
    "coachName" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "coach_settings_notices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "coach_settings_notices_clientUserId_createdAt_idx" ON "coach_settings_notices"("clientUserId", "createdAt");

ALTER TABLE "coach_settings_notices" ADD CONSTRAINT "coach_settings_notices_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coach_settings_notices" ADD CONSTRAINT "coach_settings_notices_coachUserId_fkey" FOREIGN KEY ("coachUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
