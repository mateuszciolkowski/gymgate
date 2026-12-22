-- Phone notifications about a coach's change (ADR 075). Additive: one new empty table, no change to existing tables or
-- rows. Not synced (an address belongs to one device), so no trigger is needed.
--
-- Rollback:
--   DROP TABLE "push_devices";

CREATE TABLE "push_devices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'WEB',
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_devices_address_key" ON "push_devices"("address");
CREATE INDEX "push_devices_userId_idx" ON "push_devices"("userId");

ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
