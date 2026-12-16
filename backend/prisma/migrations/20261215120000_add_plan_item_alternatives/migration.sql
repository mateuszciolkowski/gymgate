-- Alternatives of a plan exercise (#295). Additive: installed app builds never read it.
ALTER TABLE "workout_plan_items" ADD COLUMN "alternativeExerciseIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
