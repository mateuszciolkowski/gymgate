-- Data-only migration (#338): built-in plans that were stored as separate rows
-- "<series> - v1" ... "<series> - vN" become ONE plan per series with real history.
--
-- No schema change. Per series (built-in = "creatorUserId" IS NULL, name matches '^(.*) - v([0-9]+)$'):
--   1. the row with the highest vN stays as THE plan and loses the suffix;
--   2. the older rows become versions 1..N-1 in "workout_plan_versions" (exercises as
--      [{exerciseId, name}] in plan order, the shape plan.history.ts writes), named without the suffix;
--      the plan's own earlier versions, if any, follow them, and the current state is always the last one,
--      so the next edit through the API becomes the next version number;
--   3. workouts and favourites of the older rows point to the kept plan (one favourite per user);
--   4. the older rows are deleted (items, versions and favourites cascade).
-- Sync triggers log the plan rename/deletions and the repointed workouts, so the app pulls them.
-- Idempotent: after the first run no built-in name matches, so a rerun does nothing. User plans are never touched.
-- A series is skipped when a built-in plan already has the suffix-free name.
--
-- Safety: the whole file runs in one transaction (Prisma applies a migration script as one batch;
-- any failing statement rolls everything back, backups included). First, everything that is changed or
-- deleted is copied into plain tables "_backup_338_*" that the app never reads (not in schema.prisma).
-- CREATE TABLE IF NOT EXISTS keeps the first copy on a rerun. Restore: docs/database/backup-338.md.

CREATE TABLE IF NOT EXISTS "_backup_338_workout_plans" AS
  SELECT * FROM "workout_plans"
  WHERE "creatorUserId" IS NULL AND name ~ '^(.*) - v[0-9]+$';

CREATE TABLE IF NOT EXISTS "_backup_338_workout_plan_items" AS
  SELECT * FROM "workout_plan_items"
  WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");

CREATE TABLE IF NOT EXISTS "_backup_338_workout_plan_versions" AS
  SELECT * FROM "workout_plan_versions"
  WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");

-- Workout id + the plan it pointed to before (the only column of workouts this migration changes).
CREATE TABLE IF NOT EXISTS "_backup_338_workout_refs" AS
  SELECT id, "userId", "workoutPlanId" FROM "workouts"
  WHERE "workoutPlanId" IN (SELECT id FROM "_backup_338_workout_plans");

CREATE TABLE IF NOT EXISTS "_backup_338_favorites" AS
  SELECT * FROM "user_favorite_plans"
  WHERE "planId" IN (SELECT id FROM "_backup_338_workout_plans");

DO $$
DECLARE
  g RECORD;
  head RECORD;
  older_count INT;
  last_v RECORD;
  cur_ids TEXT;
  max_v INT;
BEGIN
  FOR g IN
    SELECT regexp_replace(name, ' - v[0-9]+$', '') AS base
    FROM "workout_plans"
    WHERE "creatorUserId" IS NULL AND name ~ '^(.*) - v[0-9]+$'
    GROUP BY 1
    ORDER BY 1
  LOOP
    IF g.base = '' OR EXISTS (
      SELECT 1 FROM "workout_plans" WHERE "creatorUserId" IS NULL AND name = g.base
    ) THEN
      RAISE NOTICE 'merge_builtin_plan_versions: skipped series "%"', g.base;
      CONTINUE;
    END IF;

    -- Members of the series, oldest version first.
    CREATE TEMP TABLE _pv_series AS
    SELECT p.id, p.name, p."shortName", p."isPublic", p."createdAt",
           row_number() OVER (ORDER BY substring(p.name from ' - v([0-9]+)$')::numeric, p."createdAt", p.id) AS rn
    FROM "workout_plans" p
    WHERE p."creatorUserId" IS NULL AND p.name ~ '^(.*) - v[0-9]+$'
      AND regexp_replace(p.name, ' - v[0-9]+$', '') = g.base;

    SELECT w.* INTO head FROM "workout_plans" w WHERE w.id = (SELECT id FROM _pv_series ORDER BY rn DESC LIMIT 1);
    older_count := (SELECT count(*) FROM _pv_series) - 1;

    -- The plan's own versions move after the older ones (two steps: (planId, version) is unique).
    UPDATE "workout_plan_versions" SET version = -(version + older_count) WHERE "planId" = head.id;
    UPDATE "workout_plan_versions"
      SET version = -version, name = regexp_replace(name, ' - v[0-9]+$', '')
      WHERE "planId" = head.id;

    INSERT INTO "workout_plan_versions" (id, "planId", version, name, "shortName", "isPublic", exercises, "createdAt")
    SELECT gen_random_uuid()::text, head.id, s.rn, g.base, s."shortName", s."isPublic",
           COALESCE((
             SELECT jsonb_agg(jsonb_build_object('exerciseId', i."exerciseId", 'name', e.name) ORDER BY i."orderInPlan")
             FROM "workout_plan_items" i JOIN "exercises" e ON e.id = i."exerciseId"
             WHERE i."planId" = s.id
           ), '[]'::jsonb),
           s."createdAt"
    FROM _pv_series s
    WHERE s.id <> head.id;

    -- The newest version must equal the plan as it is now (what plan.history.ts assumes on the next edit).
    SELECT v.version, v."shortName", v."isPublic",
           (SELECT COALESCE(string_agg(x ->> 'exerciseId', ',' ORDER BY ord), '')
            FROM jsonb_array_elements(v.exercises) WITH ORDINALITY t(x, ord)) AS ids
      INTO last_v
      FROM "workout_plan_versions" v WHERE v."planId" = head.id ORDER BY v.version DESC LIMIT 1;
    cur_ids := (SELECT COALESCE(string_agg(i."exerciseId", ',' ORDER BY i."orderInPlan"), '')
                FROM "workout_plan_items" i WHERE i."planId" = head.id);
    max_v := COALESCE(last_v.version, 0);

    IF last_v.version IS NULL
       OR last_v.ids <> cur_ids
       OR last_v."shortName" IS DISTINCT FROM head."shortName"
       OR last_v."isPublic" <> head."isPublic" THEN
      INSERT INTO "workout_plan_versions" (id, "planId", version, name, "shortName", "isPublic", exercises, "createdAt")
      SELECT gen_random_uuid()::text, head.id, max_v + 1, g.base, head."shortName", head."isPublic",
             COALESCE((
               SELECT jsonb_agg(jsonb_build_object('exerciseId', i."exerciseId", 'name', e.name) ORDER BY i."orderInPlan")
               FROM "workout_plan_items" i JOIN "exercises" e ON e.id = i."exerciseId"
               WHERE i."planId" = head.id
             ), '[]'::jsonb),
             CASE WHEN last_v.version IS NULL THEN head."createdAt" ELSE head."updatedAt" END;
    END IF;

    UPDATE "workouts" SET "workoutPlanId" = head.id
      WHERE "workoutPlanId" IN (SELECT id FROM _pv_series WHERE id <> head.id);

    INSERT INTO "user_favorite_plans" (id, "userId", "planId", "createdAt")
    SELECT gen_random_uuid()::text, f."userId", head.id, min(f."createdAt")
    FROM "user_favorite_plans" f
    WHERE f."planId" IN (SELECT id FROM _pv_series WHERE id <> head.id)
      AND NOT EXISTS (SELECT 1 FROM "user_favorite_plans" k WHERE k."userId" = f."userId" AND k."planId" = head.id)
    GROUP BY f."userId";

    DELETE FROM "workout_plans" WHERE id IN (SELECT id FROM _pv_series WHERE id <> head.id);
    UPDATE "workout_plans" SET name = g.base WHERE id = head.id;

    DROP TABLE _pv_series;
  END LOOP;
END
$$;
