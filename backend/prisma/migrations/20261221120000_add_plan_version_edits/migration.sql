-- Edit log of a plan version (ADR 069). Additive: one nullable column, no data change.
-- Plan versions are not synced (the history is read over REST), so no trigger is needed.
--
-- Rollback:
--   ALTER TABLE "workout_plan_versions" DROP COLUMN "edits";

ALTER TABLE "workout_plan_versions" ADD COLUMN "edits" JSONB;
