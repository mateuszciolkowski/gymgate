-- "Moje maszyny" (#694, ADR 165). Additive: four columns with defaults and one new table, no data change.
-- gym_machines is logged for sync by its existing trigger; the full photo is online only (ADR 105), so its table has none.
--
-- Rollback:
--   DROP TABLE "gym_machine_photos";
--   ALTER TABLE "gym_machines" DROP COLUMN "ordinary", DROP COLUMN "station", DROP COLUMN "exerciseIds", DROP COLUMN "thumb";

ALTER TABLE "gym_machines"
  ADD COLUMN "ordinary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "station" TEXT,
  ADD COLUMN "exerciseIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "thumb" TEXT;

CREATE TABLE "gym_machine_photos" (
    "machineId" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gym_machine_photos_pkey" PRIMARY KEY ("machineId")
);

ALTER TABLE "gym_machine_photos" ADD CONSTRAINT "gym_machine_photos_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "gym_machines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
