import { randomBytes } from "node:crypto";
import { BadRequestError, NotFoundError } from "../../common/errors.js";
import { workoutRecords } from "./records.js";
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

/** The public page: the first name, the date without the hour, the exercises with sets and records. No gym, notes or body weight. */
export const getSharedWorkout = async (token: string) => {
  const workout = /^[\w-]{22}$/.test(token) ? await repo.findShared(token) : null;
  if (!workout) throw new NotFoundError("Ten link nie działa. Mógł zostać wyłączony.");
  const items = workout.items
    .map((i) => ({ exerciseId: i.exerciseId, name: i.exercise.name, sets: i.sets.map((s): SharedSet => ({ ...s, weight: Number(s.weight) })) }))
    .filter((i) => i.sets.length > 0);

  const history = await repo.recordHistory(workout.userId, items.map((i) => i.exerciseId));
  const records = new Set(workoutRecords(history.workouts, history.place).get(workout.id)?.map((r) => r.exerciseId));

  return {
    firstName: workout.user.firstName,
    name: workout.workoutName,
    // "sv-SE" writes a date as 2026-12-30.
    date: workout.workoutDate.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }),
    durationSeconds: workout.durationSeconds,
    exercises: items.map(({ exerciseId, name, sets }) => ({ name, record: records.has(exerciseId), sets })),
  };
};
