import type { Prisma } from "@prisma/client";
import { db } from "../../config/txContext.js";

/**
 * Queries of a merge of two exercises (ADR 123). Raw SQL where Prisma would set `updatedAt`: with a new time, changes a
 * phone made offline before the merge would lose to it. The sync triggers log every row either way.
 */

/** Everyone whose data names the exercise. */
export const findUserIds = async (id: string): Promise<string[]> => {
  const rows = await db().$queryRaw<Array<{ id: string }>>`
    SELECT u."id" FROM "users" u WHERE u."id" IN (
      SELECT w."userId" FROM "workout_items" i JOIN "workouts" w ON w."id" = i."workoutId" WHERE i."exerciseId" = ${id}
      UNION SELECT "userId" FROM "workouts" WHERE ${id} = ANY("skippedPlanExerciseIds")
      UNION SELECT "userId" FROM "exercise_pending_notes" WHERE "exerciseId" = ${id}
      UNION SELECT "userId" FROM "exercise_gym_photos" WHERE "exerciseId" = ${id}
      UNION SELECT p."creatorUserId" FROM "workout_plan_items" i JOIN "workout_plans" p ON p."id" = i."planId" WHERE i."exerciseId" = ${id} OR ${id} = ANY(i."alternativeExerciseIds")
      UNION SELECT "id" FROM "users" WHERE "timedExercises" ? ${id} OR "coachTips" ? ${id} OR strpos("hintSettings"::text, ${id}) > 0
      UNION SELECT "creatorUserId" FROM "exercises" WHERE "id" = ${id}
    )`;
  return rows.map((r) => r.id);
};

/** The accounts' locks first (as every write of an account does), then both exercises. Always in id order: no deadlock between two merges. */
export const lock = async (userIds: string[], exerciseIds: string[]) => {
  await db().$queryRaw`SELECT "id" FROM "users" WHERE "id" = ANY(${userIds}) ORDER BY "id" FOR NO KEY UPDATE`;
  await db().$queryRaw`SELECT "id" FROM "exercises" WHERE "id" = ANY(${exerciseIds}) ORDER BY "id" FOR UPDATE`;
};

/** Workouts; answers the people whose statistics change. */
export const moveWorkouts = async (fromId: string, intoId: string): Promise<string[]> => {
  const people = await db().$queryRaw<Array<{ userId: string }>>`
    SELECT DISTINCT w."userId" FROM "workout_items" i JOIN "workouts" w ON w."id" = i."workoutId" WHERE i."exerciseId" = ${fromId}`;
  await db().$executeRaw`UPDATE "workout_items" SET "exerciseId" = ${intoId} WHERE "exerciseId" = ${fromId}`;
  await db().$executeRaw`UPDATE "workouts" SET "skippedPlanExerciseIds" = array_replace("skippedPlanExerciseIds", ${fromId}, ${intoId}) WHERE ${fromId} = ANY("skippedPlanExerciseIds")`;
  return people.map((p) => p.userId);
};

/** Notes for the next workout: with one on both exercises the two become one. Delete and insert, so a phone drops the old one. */
export const moveNotes = async (fromId: string, intoId: string) => {
  await db().$executeRaw`
    INSERT INTO "exercise_pending_notes" AS n ("id", "userId", "exerciseId", "note", "createdAt", "updatedAt")
    SELECT gen_random_uuid()::text, "userId", ${intoId}, "note", "createdAt", "updatedAt" FROM "exercise_pending_notes" WHERE "exerciseId" = ${fromId}
    ON CONFLICT ("userId", "exerciseId") DO UPDATE SET "note" = CASE WHEN n."note" = EXCLUDED."note" THEN n."note" ELSE n."note" || E'\n' || EXCLUDED."note" END`;
  await db().exercisePendingNote.deleteMany({ where: { exerciseId: fromId } });
};

/** A person's own machine photos (theirs on the right exercise wins) and, when the right one has none, the exercise's photos. */
export const movePhotos = async (fromId: string, intoId: string) => {
  await db().$executeRaw`
    UPDATE "exercise_gym_photos" p SET "exerciseId" = ${intoId} WHERE p."exerciseId" = ${fromId} AND NOT EXISTS (
      SELECT 1 FROM "exercise_gym_photos" o WHERE o."exerciseId" = ${intoId} AND o."userId" = p."userId" AND o."gymId" = p."gymId")`;
  if ((await db().exercisePhoto.count({ where: { exerciseId: intoId } })) > 0) return;
  await db().exercisePhoto.updateMany({ where: { exerciseId: fromId }, data: { exerciseId: intoId } });
  await db().exercisePhotoFile.updateMany({ where: { exerciseId: fromId }, data: { exerciseId: intoId } });
};

/** The measure people chose (ADR 128); what they chose for the right exercise wins. */
export const moveTimed = async (fromId: string, intoId: string) => {
  await db().$executeRaw`
    UPDATE "users" SET "timedExercises" = jsonb_build_object(${intoId}::text, "timedExercises" -> ${fromId}::text) || ("timedExercises" - ${fromId}::text)
    WHERE "timedExercises" ? ${fromId}`;
};

/** Own hint settings of the exercise (ADR 149); what they chose for the right exercise wins. */
export const moveHints = async (fromId: string, intoId: string) => {
  for (const key of ["ranges", "sets", "muted"]) {
    await db().$executeRaw`
      UPDATE "users" SET "hintSettings" = jsonb_set("hintSettings", ARRAY[${key}::text],
        jsonb_build_object(${intoId}::text, "hintSettings" -> ${key}::text -> ${fromId}::text) || (("hintSettings" -> ${key}::text) - ${fromId}::text))
      WHERE "hintSettings" -> ${key}::text ? ${fromId}`;
  }
};

/** A coach's message waiting at the exercise (ADR 177); one at the right exercise wins. */
export const moveTips = async (fromId: string, intoId: string) => {
  await db().$executeRaw`
    UPDATE "users" SET "coachTips" = jsonb_build_object(${intoId}::text, "coachTips" -> ${fromId}::text) || ("coachTips" - ${fromId}::text)
    WHERE "coachTips" ? ${fromId}`;
};

/** Items of every plan that names the exercise, also as an alternative. */
export const findPlanItems = (id: string) =>
  db().workoutPlanItem.findMany({
    where: { plan: { items: { some: { OR: [{ exerciseId: id }, { alternativeExerciseIds: { has: id } }] } } } },
    select: { id: true, planId: true, exerciseId: true, alternativeExerciseIds: true, supersetGroup: true },
  });
export const deletePlanItem = (id: string) => db().workoutPlanItem.delete({ where: { id }, select: { id: true } });
export const updatePlanItem = (id: string, data: { exerciseId: string; alternativeExerciseIds: string[]; supersetGroup: string | null }) =>
  db().workoutPlanItem.update({ where: { id }, data, select: { id: true } });

/** Plan history (ADR 046, 069) that names the exercise. */
export const findVersions = (id: string) =>
  db().$queryRaw<Array<{ id: string; exercises: Prisma.JsonValue; edits: Prisma.JsonValue }>>`
    SELECT "id", "exercises", "edits" FROM "workout_plan_versions" WHERE strpos("exercises"::text, ${id}) > 0 OR strpos("edits"::text, ${id}) > 0`;
export const updateVersion = (id: string, exercises: Prisma.InputJsonValue, edits: Prisma.InputJsonValue | null) =>
  db().workoutPlanVersion.update({ where: { id }, data: { exercises, ...(edits !== null && { edits }) }, select: { id: true } });

/** The old id leads to the right exercise from now on, also ids merged into the old one before. */
export const remember = async (fromId: string, intoId: string) => {
  await db().exerciseMerge.updateMany({ where: { intoId: fromId }, data: { intoId } });
  await db().exerciseMerge.create({ data: { fromId, intoId } });
};

export const deleteExercise = (id: string) => db().exercise.delete({ where: { id }, select: { id: true } });
