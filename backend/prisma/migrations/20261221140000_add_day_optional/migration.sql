-- Extra day of a plan with days (ADR 070). Additive: one column with a default, no data change.
-- The existing workout_plans sync trigger already logs every change of the row.
--
-- Rollback:
--   ALTER TABLE "workout_plans" DROP COLUMN "dayOptional";

ALTER TABLE "workout_plans" ADD COLUMN "dayOptional" BOOLEAN NOT NULL DEFAULT false;
