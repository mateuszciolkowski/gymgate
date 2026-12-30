import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import type { hintSettings } from "../auth/auth.schema.js";
import * as userRepo from "./user.repository.js";

/** What a client changed (ADR 149): only the changed settings; null (or `muted: false`) takes an exercise's own choice away. */
export type HintChange = z.infer<typeof hintSettings>;

const PER_EXERCISE = ["ranges", "sets", "muted"] as const;
/** Upper bound of the stored choices of each kind; the oldest ones go first. */
export const MAX_HINT_EXERCISES = 2000;

/** Stored settings plus a change, exercise by exercise, so two devices that change different things never overwrite each other. */
export function mergeHintSettings(stored: unknown, change: HintChange): Record<string, unknown> {
  const base = (stored ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...base, ...change };
  for (const key of PER_EXERCISE) {
    if (!change[key]) continue;
    const merged = Object.entries({ ...(base[key] as object | undefined), ...change[key] }).filter(([, value]) => value !== null && value !== false);
    next[key] = Object.fromEntries(merged.slice(-MAX_HINT_EXERCISES));
  }
  return next;
}

/** Read, merge and save; both write paths call it inside `runInUserTx`, so the read holds the user-row lock. */
export const saveHintSettings = async (userId: string, change: HintChange) => {
  await userRepo.updateHintSettings(userId, mergeHintSettings(await userRepo.findHintSettings(userId), change) as Prisma.InputJsonObject);
};
