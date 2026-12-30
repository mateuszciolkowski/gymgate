-- Link to a finished workout for people without an account (ADR 156). One new table, nothing existing changes.
-- Rollback: DROP TABLE "workout_shares";
CREATE TABLE "workout_shares" (
    "token" TEXT NOT NULL,
    "workoutId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workout_shares_pkey" PRIMARY KEY ("token")
);

CREATE UNIQUE INDEX "workout_shares_workoutId_key" ON "workout_shares"("workoutId");

ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
