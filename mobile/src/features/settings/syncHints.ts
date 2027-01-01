import { eq } from "drizzle-orm";
import { getProfile, setHintSettings, setTrainingSettings } from "@/db/repositories";
import { syncState } from "@/db/schema";
import type { Ctx } from "@/db/types";
import { adoptAccountHints, adoptAccountTraining, hintsSent, ownsHints, trainingSent, waitingHints, waitingTraining } from "./progressionStore";
import { refreshUnits } from "./weightUnitStore";

/** Queues the changes of the hint and training settings that wait on this device (ADR 149, 173); true when there were any. */
export function sendHints(ctx: Ctx): boolean {
  if (!ownsHints(ctx.userId)) return false;
  const hints = waitingHints();
  if (hints) {
    setHintSettings(ctx, hints);
    hintsSent(hints);
  }
  const training = waitingTraining();
  if (training) {
    setTrainingSettings(ctx, training);
    trainingSent(training);
  }
  return hints !== null || training !== null;
}

/** Takes over the account's settings. Waits for a finished pull (no cursor until then), so the account's are known and win. */
export function adoptHints(ctx: Ctx): boolean {
  const pulled = ctx.db.select().from(syncState).where(eq(syncState.id, 1)).get()?.cursor;
  const account = getProfile(ctx.db);
  if (!pulled || !account) return false;
  adoptAccountTraining(ctx.userId, account.trainingSettings);
  refreshUnits();
  adoptAccountHints(ctx.userId, account.hintSettings);
  return sendHints(ctx);
}
