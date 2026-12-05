import { eq } from "drizzle-orm";
import { syncState } from "../db/schema";
import type { Clock, Db } from "../db/types";

/** Stored `serverTime - deviceTime` in ms (0 until the first server response). */
export function getClockOffset(db: Db): number {
  return db.select().from(syncState).where(eq(syncState.id, 1)).get()?.clockOffsetMs ?? 0;
}

/**
 * Call with `serverTime` of every push/pull response and the device time the request was sent at. The server stamps
 * its time somewhere during the request, so the midpoint is compared; measuring at arrival alone would make the
 * offset wrong by the whole duration of a slow request.
 */
export function recordServerTime(db: Db, serverTimeIso: string, sentAtMs: number, receivedAtMs: number = Date.now()): void {
  const clockOffsetMs = Math.round(new Date(serverTimeIso).getTime() - (sentAtMs + receivedAtMs) / 2);
  db.insert(syncState).values({ id: 1, clockOffsetMs }).onConflictDoUpdate({ target: syncState.id, set: { clockOffsetMs } }).run();
}

/**
 * How far a stored timestamp may be ahead of the corrected time and still hold the clock back. Offset changes are
 * bounded by the request timeout (15 s); anything further ahead is a wrong device clock from before a sync and is
 * dropped, so the clock cannot stay stuck in the future.
 */
const MAX_HOLD_MS = 60_000;

/**
 * Device time corrected by the stored offset (PLAN 4.3). The server additionally clamps future times.
 * Monotonic per database, across restarts: the offset moves with every response, and without this a later edit could
 * get an earlier `at` than the previous one and lose to it on the server as `superseded`.
 */
export function makeClock(db: Db, nowMs: () => number = Date.now): Clock {
  return () => {
    const row = db.select().from(syncState).where(eq(syncState.id, 1)).get();
    const corrected = nowMs() + (row?.clockOffsetMs ?? 0);
    const last = row?.lastIssuedAtMs ?? 0;
    const at = last >= corrected && last - corrected < MAX_HOLD_MS ? last + 1 : corrected;
    db.insert(syncState).values({ id: 1, lastIssuedAtMs: at }).onConflictDoUpdate({ target: syncState.id, set: { lastIssuedAtMs: at } }).run();
    return new Date(at).toISOString();
  };
}
