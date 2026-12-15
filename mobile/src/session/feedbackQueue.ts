import { asc, count, eq, sql } from "drizzle-orm";
import { HttpError, isTransient, NetworkError, ReauthRequiredError, TimeoutError } from "../api/errors";
import { feedbackQueue } from "../db/schema";
import type { Db } from "../db/types";

export interface FeedbackPayload {
  type: string;
  message: string;
  context: Record<string, string | undefined>;
}

/** Stores a report that could not be sent (#144); `flushFeedback` sends it later. */
export function queueFeedback(db: Db, payload: FeedbackPayload, id: string, at: string): void {
  db.insert(feedbackQueue).values({ id, payload: JSON.stringify(payload), createdAt: at }).run();
}

/** Reports still waiting to be sent; logout counts them with the unsent changes (they live in the per-user database). */
export const queuedFeedbackCount = (db: Db): number => db.select({ n: count() }).from(feedbackQueue).get()?.n ?? 0;

/**
 * True when a new report never reached the server (no connection, timeout, a new login needed): it is queued.
 * A server that answered (429, 5xx, 400) shows its error in the form instead, so the user knows.
 */
export function shouldQueueFeedback(error: unknown): boolean {
  return error instanceof NetworkError || error instanceof TimeoutError || error instanceof ReauthRequiredError;
}

/** The server's rate limit refused the report (#157): it is queued too, and the form says so. */
export const isFeedbackRateLimited = (error: unknown): boolean => error instanceof HttpError && error.status === 429;

/** A queued report stays for the next run unless the server refused it for good. */
const keepQueued = (error: unknown): boolean => isTransient(error) || error instanceof ReauthRequiredError;

/**
 * Sends queued reports oldest first. A sent report is removed; one the server refuses for good (4xx other than 429)
 * is dropped, since sending it again cannot succeed. Anything else (offline, 5xx, rate limit, re-login) keeps it and
 * stops the run until the next call. Returns how many were sent.
 */
export async function flushFeedback(db: Db, post: (body: FeedbackPayload) => Promise<unknown>): Promise<number> {
  let sent = 0;
  for (const row of db.select().from(feedbackQueue).orderBy(asc(feedbackQueue.createdAt)).all()) {
    try {
      await post(JSON.parse(row.payload) as FeedbackPayload);
      db.delete(feedbackQueue).where(eq(feedbackQueue.id, row.id)).run();
      sent++;
    } catch (error) {
      if (error instanceof HttpError && !keepQueued(error)) {
        console.warn("queued feedback refused, dropped:", error);
        db.delete(feedbackQueue).where(eq(feedbackQueue.id, row.id)).run();
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      db.update(feedbackQueue)
        .set({ attempts: sql`${feedbackQueue.attempts} + 1`, lastError: message })
        .where(eq(feedbackQueue.id, row.id))
        .run();
      break;
    }
  }
  return sent;
}
