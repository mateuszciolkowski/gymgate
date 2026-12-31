-- Shared machines (ADR 167). Additive: one new table and one nullable column, no data change.
-- gym_machines is logged for sync by its existing trigger; shared_machines is online only, so it has none.
--
-- Rollback:
--   ALTER TABLE "gym_machines" DROP COLUMN "sharedId";
--   DROP TABLE "shared_machines";

CREATE TABLE "shared_machines" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "station" TEXT,
    "exerciseIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "thumb" TEXT,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shared_machines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "shared_machines_gymId_idx" ON "shared_machines"("gymId");
ALTER TABLE "shared_machines" ADD CONSTRAINT "shared_machines_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "gym_machines" ADD COLUMN "sharedId" TEXT;
CREATE INDEX "gym_machines_sharedId_idx" ON "gym_machines"("sharedId");
ALTER TABLE "gym_machines" ADD CONSTRAINT "gym_machines_sharedId_fkey" FOREIGN KEY ("sharedId") REFERENCES "shared_machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
