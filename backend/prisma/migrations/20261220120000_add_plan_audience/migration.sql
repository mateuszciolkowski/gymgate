-- Plan audience (#402, ADR 058). Additive: one enum type and one nullable column, no trigger change
-- (gg_sync_workout_plans already logs every row update, so the backfill reaches the app's pull).
-- Only built-in plans (creatorUserId NULL) get a value; own plans stay NULL. NULL reads as "UNISEX".
--
-- Rollback:
--   ALTER TABLE "workout_plans" DROP COLUMN "audience";
--   DROP TYPE "PlanAudience";
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261220120000_add_plan_audience';

-- CreateEnum
CREATE TYPE "PlanAudience" AS ENUM ('MALE', 'FEMALE', 'UNISEX');

-- AlterTable
ALTER TABLE "workout_plans" ADD COLUMN "audience" "PlanAudience";

-- Built-in plans: by the name the seed gives them ("FBW Mężczyzna - …", "FBW Kobieta - …"), the rest unisex.
UPDATE "workout_plans"
SET "audience" = CASE
    WHEN "name" ILIKE '%mężczyzn%' THEN 'MALE'::"PlanAudience"
    WHEN "name" ILIKE '%kobiet%' THEN 'FEMALE'::"PlanAudience"
    ELSE 'UNISEX'::"PlanAudience"
END
WHERE "creatorUserId" IS NULL;
