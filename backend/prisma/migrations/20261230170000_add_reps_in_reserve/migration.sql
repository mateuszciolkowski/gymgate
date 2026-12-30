-- Reps in reserve (#590, ADR 157). Additive: one nullable column, no data change.
-- Sets are logged for sync by their existing trigger.
--
-- Rollback:
--   ALTER TABLE "workout_sets" DROP COLUMN "repsInReserve";

ALTER TABLE "workout_sets" ADD COLUMN "repsInReserve" INTEGER;
