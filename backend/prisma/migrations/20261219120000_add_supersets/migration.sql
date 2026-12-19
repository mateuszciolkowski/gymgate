-- Supersets (#341). Additive: two nullable columns; installed app builds never read them.
-- The existing trigger gg_sync_log_change() already logs every change of both tables.
--
-- Rollback:
--   ALTER TABLE "workout_items" DROP COLUMN "supersetGroup";
--   ALTER TABLE "workout_plan_items" DROP COLUMN "supersetGroup";

ALTER TABLE "workout_plan_items" ADD COLUMN "supersetGroup" TEXT;
ALTER TABLE "workout_items" ADD COLUMN "supersetGroup" TEXT;
