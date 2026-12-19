-- Plan versions (ADR 046). Additive: two columns, no trigger change
-- (gg_sync_workouts / gg_sync_workout_plans already log every row update).
-- Workouts are not backfilled: a NULL workoutPlanVersion is derived from the version dates.
-- Plans that already have several automatic history rows keep them as real versions: their
-- current version is the newest row, so the next edit corrects that row and no older one.
--
-- Rollback (loses only the version numbers):
--   ALTER TABLE "workouts" DROP COLUMN "workoutPlanVersion";
--   ALTER TABLE "workout_plans" DROP COLUMN "currentVersion";
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219130000_add_plan_versions';

-- AlterTable
ALTER TABLE "workout_plans" ADD COLUMN "currentVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "workouts" ADD COLUMN "workoutPlanVersion" INTEGER;

-- Existing plans: current version = newest history row.
UPDATE "workout_plans" p
SET "currentVersion" = v."maxVersion"
FROM (
    SELECT "planId", MAX("version") AS "maxVersion"
    FROM "workout_plan_versions"
    GROUP BY "planId"
) v
WHERE v."planId" = p."id" AND v."maxVersion" > 1;
