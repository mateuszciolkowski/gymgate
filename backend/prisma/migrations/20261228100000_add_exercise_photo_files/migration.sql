-- Files of exercise photos added in the admin panel (ADR 122). Photos committed to backend/uploads stay there; these are
-- served under the same address, so both clients and installed app builds read them like the old ones.
-- Additive: a new table only, existing rows and files stay as they are.
--
-- Rollback: DELETE FROM "exercise_photos" p USING "exercise_photo_files" f WHERE p."photoUrl" = 'exercise-photos/' || f."name";
--           DROP TABLE "exercise_photo_files";

CREATE TABLE "exercise_photo_files" (
    "name" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_photo_files_pkey" PRIMARY KEY ("name")
);

CREATE INDEX "exercise_photo_files_exerciseId_idx" ON "exercise_photo_files"("exerciseId");

ALTER TABLE "exercise_photo_files" ADD CONSTRAINT "exercise_photo_files_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;
