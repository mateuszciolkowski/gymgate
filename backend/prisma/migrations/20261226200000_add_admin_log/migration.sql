-- What an admin opened or changed in the admin panel (#419, ADR 107). Additive: one new table, nothing existing changes.
-- No foreign keys on purpose: an entry stays when the account it is about is deleted. Online only, so no sync trigger.
--
-- Rollback: DROP TABLE "admin_log";

CREATE TABLE "admin_log" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "subjectUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_log_createdAt_idx" ON "admin_log"("createdAt");
