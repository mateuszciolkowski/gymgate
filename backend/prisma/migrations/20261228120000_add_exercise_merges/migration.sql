-- Exercises merged into another one in the admin panel (ADR 123). Additive: one new table.
-- A device that was offline during the merge still sends the old id; the server follows this table.
--
-- Rollback: DROP TABLE IF EXISTS "exercise_merges";

CREATE TABLE "exercise_merges" (
    "fromId" TEXT NOT NULL,
    "intoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_merges_pkey" PRIMARY KEY ("fromId")
);

CREATE INDEX "exercise_merges_intoId_idx" ON "exercise_merges"("intoId");

ALTER TABLE "exercise_merges" ADD CONSTRAINT "exercise_merges_intoId_fkey" FOREIGN KEY ("intoId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;
