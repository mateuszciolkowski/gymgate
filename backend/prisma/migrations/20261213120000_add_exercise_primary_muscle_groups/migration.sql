-- ADR 017: primary muscle groups next to the full list. Additive; old clients keep reading "muscleGroups".
ALTER TABLE "exercises" ADD COLUMN "primaryMuscleGroups" "MuscleGroup"[] NOT NULL DEFAULT ARRAY[]::"MuscleGroup"[];

-- The first group of every existing exercise is its primary one (built-in convention). Fires the sync trigger,
-- so clients pull every exercise again with the new field.
UPDATE "exercises"
SET "primaryMuscleGroups" = ARRAY["muscleGroups"[1]]
WHERE cardinality("muscleGroups") > 0;
