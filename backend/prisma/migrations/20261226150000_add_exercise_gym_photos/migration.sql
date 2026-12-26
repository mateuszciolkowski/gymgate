-- The user's own photo of an exercise's machine in one gym (#502, ADR 105). Additive: one new table, nothing existing changes.
-- Online only, so it has no sync trigger.
--
-- Rollback: DROP TABLE "exercise_gym_photos";

CREATE TABLE "exercise_gym_photos" (
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_gym_photos_pkey" PRIMARY KEY ("userId", "exerciseId", "gymId")
);

CREATE INDEX "exercise_gym_photos_exerciseId_idx" ON "exercise_gym_photos"("exerciseId");
CREATE INDEX "exercise_gym_photos_gymId_idx" ON "exercise_gym_photos"("gymId");

ALTER TABLE "exercise_gym_photos" ADD CONSTRAINT "exercise_gym_photos_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exercise_gym_photos" ADD CONSTRAINT "exercise_gym_photos_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exercise_gym_photos" ADD CONSTRAINT "exercise_gym_photos_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
