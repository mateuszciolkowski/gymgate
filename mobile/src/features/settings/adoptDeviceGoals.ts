import { eq } from "drizzle-orm";
import { getProfile, setWeeklyGoals } from "@/db/repositories";
import { syncState } from "@/db/schema";
import type { Ctx } from "@/db/types";
import { clearDeviceGoals, deviceGoals } from "./progressionStore";

/**
 * Moves the weekly goal kept on this device before ADR 022 to the account, once. Waits for a finished pull (the
 * cursor is empty until then), so a goal already set on the account in the PWA is known and wins.
 */
export function adoptDeviceGoals(ctx: Ctx): boolean {
  const goals = deviceGoals();
  const pulled = ctx.db.select().from(syncState).where(eq(syncState.id, 1)).get()?.cursor;
  const account = getProfile(ctx.db);
  if (!goals || !pulled || !account) return false;
  const adopt = !account.weeklyGoals;
  if (adopt) setWeeklyGoals(ctx, goals);
  clearDeviceGoals();
  return adopt;
}
