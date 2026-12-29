import * as userRepo from "./user.repository.js";

/** What the user chose for an exercise (ADR 128): true = time, false = repetitions; no key = the exercise's default. */
export type TimedExercises = Record<string, boolean>;
export type TimedChange = { exerciseId: string; timed: boolean };

/** Upper bound of the stored choices; the oldest ones go first. */
export const MAX_TIMED_EXERCISES = 2000;

/** Stored choices plus one change, so two devices that change different exercises offline never overwrite each other. */
export function mergeTimedExercise(stored: unknown, change: TimedChange): TimedExercises {
  const { [change.exerciseId]: _old, ...rest } = (stored ?? {}) as TimedExercises;
  return Object.fromEntries([...Object.entries(rest), [change.exerciseId, change.timed]].slice(-MAX_TIMED_EXERCISES));
}

/** Read, merge and save; both write paths call it inside `runInUserTx`, so the read holds the user-row lock. */
export const saveTimedExercise = async (userId: string, change: TimedChange) => {
  await userRepo.updateTimedExercises(userId, mergeTimedExercise(await userRepo.findTimedExercises(userId), change));
};
