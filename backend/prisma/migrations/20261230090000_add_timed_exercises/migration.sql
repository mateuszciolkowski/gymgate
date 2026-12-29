-- Timed exercises (#591, ADR 128). Additive: three columns and one trigger, no data change.
-- Sets and exercises are logged for sync by their existing triggers; the users trigger reuses
-- gg_sync_log_default_gym(), which logs a change of the profile (like bodyWeights).
--
-- Rollback:
--   DROP TRIGGER IF EXISTS gg_sync_users_timed_exercises ON "users";
--   ALTER TABLE "users" DROP COLUMN "timedExercises";
--   ALTER TABLE "exercises" DROP COLUMN "timed";
--   ALTER TABLE "workout_sets" DROP COLUMN "durationSeconds";

ALTER TABLE "workout_sets" ADD COLUMN "durationSeconds" INTEGER;
ALTER TABLE "exercises" ADD COLUMN "timed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "timedExercises" JSONB;

CREATE TRIGGER gg_sync_users_timed_exercises AFTER UPDATE ON "users"
    FOR EACH ROW WHEN (NEW."timedExercises" IS DISTINCT FROM OLD."timedExercises")
    EXECUTE FUNCTION gg_sync_log_default_gym();
