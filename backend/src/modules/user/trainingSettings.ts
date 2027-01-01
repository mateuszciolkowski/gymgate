import type { z } from "zod";
import type { trainingSettings } from "../auth/auth.schema.js";
import * as userRepo from "./user.repository.js";

/** Training settings that were changed (ADR 173): only those, never the whole state. */
export type TrainingChange = z.infer<typeof trainingSettings>;

/** Read, merge and save; every write path calls it inside `runInUserTx`, so the read holds the user-row lock. */
export const saveTrainingSettings = async (userId: string, change: TrainingChange) => {
  const stored = (await userRepo.findTrainingSettings(userId)) as TrainingChange | null;
  await userRepo.updateTrainingSettings(userId, { ...stored, ...change });
};
