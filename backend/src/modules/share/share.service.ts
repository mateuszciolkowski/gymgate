import { randomBytes } from "node:crypto";
import { BadRequestError, NotFoundError } from "../../common/errors.js";
import * as repo from "./share.repository.js";

/** A link to a finished workout that opens without an account (#661, ADR 156). */

const ownWorkout = async (workoutId: string, userId: string) => {
  const workout = await repo.findOwnWorkout(workoutId, userId);
  if (!workout) throw new NotFoundError("Trening nie znaleziony");
  return workout;
};

export const getShare = async (workoutId: string, userId: string) => (await ownWorkout(workoutId, userId)).share;

export const createShare = async (workoutId: string, userId: string) => {
  const workout = await ownWorkout(workoutId, userId);
  if (workout.status !== "COMPLETED") throw new BadRequestError("Najpierw zakończ trening");
  return workout.share ?? repo.createShare(workoutId, randomBytes(16).toString("base64url"));
};

export const deleteShare = async (workoutId: string, userId: string) => {
  await ownWorkout(workoutId, userId);
  await repo.deleteShare(workoutId);
};

interface SharedSet {
  weight: number;
  repetitions: number;
  durationSeconds: number | null;
  warmUp: boolean;
}

const isTimed = (s: Pick<SharedSet, "durationSeconds">) => (s.durationSeconds ?? 0) > 0;
/** What decides between two sets, the more important number first. */
const rank = (s: { weight: unknown; repetitions: number; durationSeconds: number | null }): [number, number] =>
  isTimed(s) ? [s.durationSeconds!, Number(s.weight)] : [Number(s.weight), s.repetitions];
const beats = (a: [number, number], b: [number, number]) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

/** The public page: the first name, the date without the hour, the exercises with sets and records. No gym, notes or body weight. */
export const getSharedWorkout = async (token: string) => {
  const workout = /^[\w-]{22}$/.test(token) ? await repo.findShared(token) : null;
  if (!workout) throw new NotFoundError("Ten link nie działa. Mógł zostać wyłączony.");
  const items = workout.items
    .map((i) => ({ exerciseId: i.exerciseId, name: i.exercise.name, sets: i.sets.map((s): SharedSet => ({ ...s, weight: Number(s.weight) })) }))
    .filter((i) => i.sets.length > 0);

  const isRecord = async (exerciseId: string) => {
    const today = items.filter((i) => i.exerciseId === exerciseId).flatMap((i) => i.sets).filter((s) => !s.warmUp);
    const kinds = [true, false].map(async (timed) => {
      const sets = today.filter((s) => isTimed(s) === timed).map(rank);
      if (sets.length === 0) return false;
      const before = await repo.bestBefore(workout.userId, exerciseId, workout.workoutDate, timed);
      return !!before && sets.some((s) => beats(s, rank(before)));
    });
    return (await Promise.all(kinds)).some(Boolean);
  };
  const ids = [...new Set(items.map((i) => i.exerciseId))];
  const records = new Map(await Promise.all(ids.map(async (id) => [id, await isRecord(id)] as const)));

  return {
    firstName: workout.user.firstName,
    name: workout.workoutName,
    // "sv-SE" writes a date as 2026-12-30.
    date: workout.workoutDate.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }),
    durationSeconds: workout.durationSeconds,
    exercises: items.map(({ exerciseId, name, sets }) => ({ name, record: records.get(exerciseId) ?? false, sets })),
  };
};
