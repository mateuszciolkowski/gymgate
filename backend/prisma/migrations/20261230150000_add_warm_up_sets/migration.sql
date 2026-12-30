-- Warm-up sets (#587, ADR 154). Additive: one column with a default, no data change.
-- Sets are logged for sync by their existing trigger.
--
-- Rollback:
--   ALTER TABLE "workout_sets" DROP COLUMN "warmUp";

ALTER TABLE "workout_sets" ADD COLUMN "warmUp" BOOLEAN NOT NULL DEFAULT false;
