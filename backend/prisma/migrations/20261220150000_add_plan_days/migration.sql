-- Plans with days (ADR 065). Additive: four nullable columns and an index, no trigger change
-- (gg_sync_workout_plans already logs every row update, so the backfill reaches the app's pull).
-- Rows sharing "programId" are the days of one plan named "programName"; NULL = a one-day plan (every own plan today).
-- Old clients ignore the columns and keep showing each day as its own plan under its full name.
-- Data: only the built-in "FBW Mężczyzna - Trening A/B/C" and "FBW Kobieta - Trening A/B/C" rows are grouped, one
-- plan per prefix with days "Trening A/B/C"; names stay, own plans are untouched (the owner groups them in the app).
--
-- Rollback:
--   DROP INDEX "workout_plans_programId_idx";
--   ALTER TABLE "workout_plans" DROP COLUMN "programId", DROP COLUMN "programName",
--     DROP COLUMN "dayName", DROP COLUMN "dayOrder";
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261220150000_add_plan_days';

-- AlterTable
ALTER TABLE "workout_plans" ADD COLUMN "programId" TEXT,
ADD COLUMN "programName" TEXT,
ADD COLUMN "dayName" TEXT,
ADD COLUMN "dayOrder" INTEGER;

-- CreateIndex
CREATE INDEX "workout_plans_programId_idx" ON "workout_plans"("programId");

-- Built-in plans named "<plan> - Trening <letter>": the same programId for one prefix (stable, derived from it).
UPDATE "workout_plans"
SET "programId" = md5('gymgate-builtin-program:' || split_part("name", ' - ', 1))::uuid::text,
    "programName" = split_part("name", ' - ', 1),
    "dayName" = split_part("name", ' - ', 2),
    "dayOrder" = ascii(right("name", 1)) - ascii('A')
WHERE "creatorUserId" IS NULL
  AND "name" ~ '^FBW (Mężczyzna|Kobieta) - Trening [A-Z]$';
