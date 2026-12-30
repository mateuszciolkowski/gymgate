import { eq } from "drizzle-orm";
import { getProfile, setHintSettings } from "@/db/repositories";
import { syncState } from "@/db/schema";
import type { Ctx } from "@/db/types";
import { adoptAccountHints, hintsSent, ownsHints, waitingHints } from "./progressionStore";

/** Queues the changes of the hint settings that wait on this device (ADR 149); true when there were any. */
export function sendHints(ctx: Ctx): boolean {
  const waiting = waitingHints();
  if (!waiting || !ownsHints(ctx.userId)) return false;
  setHintSettings(ctx, waiting);
  hintsSent(waiting);
  return true;
}

/** Takes over the account's settings. Waits for a finished pull (no cursor until then), so the account's are known and win. */
export function adoptHints(ctx: Ctx): boolean {
  const pulled = ctx.db.select().from(syncState).where(eq(syncState.id, 1)).get()?.cursor;
  const account = getProfile(ctx.db);
  if (!pulled || !account) return false;
  adoptAccountHints(ctx.userId, account.hintSettings);
  return sendHints(ctx);
}
