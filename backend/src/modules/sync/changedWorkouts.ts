import { createHash } from "node:crypto";
import { getUserWorkouts } from "../workout/workout.service.js";

/** A fingerprint of everything the client gets, so a change of a set, an exercise's name or a photo counts too. */
const versionOf = (workout: object) => createHash("sha256").update(JSON.stringify(workout)).digest("base64url").slice(0, 16);

/**
 * The PWA's refresh (ADR 150): ids of all workouts, newest first, and in full only those whose version the client lacks.
 * A workout missing from `ids` is gone.
 */
export const changedWorkouts = async (userId: string, known: Record<string, string>) => {
  const workouts = (await getUserWorkouts(userId)).map((workout) => ({ ...workout, serverVersion: versionOf(workout) }));
  return { ids: workouts.map((w) => w.id), changed: workouts.filter((w) => known[w.id] !== w.serverVersion) };
};
