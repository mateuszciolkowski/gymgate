-- What people do in both clients, for the admin's journal (#637, ADR 140). Additive: one new table, nothing existing changes.
-- Goes away with the account. Read only online by an admin, so no sync trigger.
--
-- Rollback: DROP TABLE "activity_log";

CREATE TABLE "activity_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "details" JSONB,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "activity_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "activity_log_at_idx" ON "activity_log"("at");
CREATE INDEX "activity_log_userId_at_idx" ON "activity_log"("userId", "at");
