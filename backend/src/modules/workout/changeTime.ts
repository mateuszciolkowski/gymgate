import { z } from "zod";

/**
 * How long ago (ms) the change was made on the device, sent by the PWA with a change that waited in its queue. An age,
 * not a time: a phone with a wrong clock still says it right. Without it the change is from now, as before.
 */
export const changeAgeMs = z.number().int().nonnegative().max(366 * 86_400_000).optional();

/**
 * Two changes made one after another on one device may be stored this much apart (slow request, waking server), so a
 * change counts as older only beyond it.
 */
const TOLERANCE_MS = 2 * 60_000;

/** When the queued change was made, by the server's clock; undefined = now. */
export const changedAt = (age: number | undefined, now = new Date()): Date | undefined =>
  age === undefined ? undefined : new Date(now.getTime() - age);

/** Newer change wins (as in sync push): whether the record was changed after this queued change was made. */
export const isOlderChange = (at: Date | undefined, recordUpdatedAt: Date): boolean =>
  at !== undefined && recordUpdatedAt.getTime() - at.getTime() > TOLERANCE_MS;

/** `updatedAt` to store for a queued change; it never moves back. */
export const queuedUpdate = (at: Date | undefined, recordUpdatedAt: Date): { updatedAt?: Date } =>
  at === undefined ? {} : { updatedAt: at > recordUpdatedAt ? at : recordUpdatedAt };
