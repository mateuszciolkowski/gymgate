-- ADR 029: equipment, family and detailed muscles. Additive; old builds keep reading muscleGroups / primaryMuscleGroups.
ALTER TYPE "MuscleGroup" ADD VALUE 'UPPER_CHEST';
ALTER TYPE "MuscleGroup" ADD VALUE 'LOWER_CHEST';
ALTER TYPE "MuscleGroup" ADD VALUE 'FRONT_DELTS';
ALTER TYPE "MuscleGroup" ADD VALUE 'SIDE_DELTS';
ALTER TYPE "MuscleGroup" ADD VALUE 'REAR_DELTS';
ALTER TYPE "MuscleGroup" ADD VALUE 'GLUTE_MEDIUS';

CREATE TYPE "Equipment" AS ENUM ('FREE_WEIGHT', 'MACHINE', 'PLATE_LOADED', 'CABLE', 'BODYWEIGHT');

ALTER TABLE "exercises"
  ADD COLUMN "muscles" "MuscleGroup"[] NOT NULL DEFAULT ARRAY[]::"MuscleGroup"[],
  ADD COLUMN "primaryMuscles" "MuscleGroup"[] NOT NULL DEFAULT ARRAY[]::"MuscleGroup"[],
  ADD COLUMN "equipment" "Equipment",
  ADD COLUMN "familyId" TEXT,
  ADD COLUMN "compound" BOOLEAN;

CREATE INDEX "exercises_familyId_idx" ON "exercises"("familyId");

-- Detailed muscles of existing rows = fromLegacy(legacy groups): BACK -> lats + middle back, SHOULDERS -> three delts.
-- Uses only values that existed before this migration (new enum values cannot be used in the same transaction),
-- so SHOULDERS stays as a placeholder here and is expanded by the next migration. Fires the sync trigger.
UPDATE "exercises" SET
  "muscles" = "muscleGroups",
  "primaryMuscles" = "primaryMuscleGroups";
