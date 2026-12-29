-- Workouts outside the weekly goal (#611, ADR 125). Additive: two columns with a default, no data change.
-- The existing sync triggers of both tables already log every change of a row.
--
-- Rollback:
--   ALTER TABLE "workouts" DROP COLUMN "outsideGoal";
--   ALTER TABLE "workout_plans" DROP COLUMN "outsideGoal";

ALTER TABLE "workout_plans" ADD COLUMN "outsideGoal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "workouts" ADD COLUMN "outsideGoal" BOOLEAN NOT NULL DEFAULT false;
