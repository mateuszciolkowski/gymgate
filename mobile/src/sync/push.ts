import { asc, eq } from "drizzle-orm";
import type { PushResponse, Transport } from "../api/contract";
import { ApiError, HttpError } from "../api/errors";
import { outbox } from "../db/schema";
import { polishServerMessage } from "../domain/serverMessages";
import type { Db } from "../db/types";
import { applyPull, currentToPull } from "./apply";
import { recordServerTime } from "./clock";
import { markApplied, markAttempt, markRejected, MAX_BATCH, nextBatch, type OutboxEntity, type OutboxRow } from "./outbox";

export interface PushDeps {
  db: Db;
  api: Transport;
  deviceId: string;
  /** ISO time for issue rows. */
  now: () => string;
  /** True once the engine was stopped (logout, account switch): no further batch is sent. */
  isStopped?: () => boolean;
}

export interface PushOutcome {
  sent: number;
  rejected: number;
}

/** The server's JSON body limit is 100 kB; a batch stays well below it. */
export const MAX_BATCH_BYTES = 60_000;
/** A single operation that failed this many times on its own is parked as a rejected issue. */
export const PARK_AFTER_ATTEMPTS = 3;
/** Failures that halve a full batch down to one operation: 100 -> 50 -> 25 -> 12 -> 6 -> 3 -> 1 (6 for 100). */
const HALVINGS = Math.floor(Math.log2(MAX_BATCH));
export const PARKED_CODE = "push_failed";

/**
 * The server answered, and the answer blames what was sent (4xx such as 413, a 500, a response without results):
 * resending the same batch cannot help. `cause` is the original failure.
 */
export class PushFailedError extends Error {
  constructor(readonly cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "PushFailedError";
  }

  /**
   * Only a 4xx says "this operation is wrong". A 5xx or a response without results can be a server bug that hits
   * every push: parking on it would turn the whole outbox into rejected issues, one operation after another.
   */
  get parkable(): boolean {
    return this.cause instanceof HttpError && this.cause.status >= 400 && this.cause.status < 500;
  }
}

/** Not the batch's fault: no connection, timeout, re-login, rate limit, gateway errors of a server that is down. */
const NOT_THE_BATCH = new Set([401, 408, 429, 502, 503, 504]);
const blamesBatch = (error: unknown): boolean =>
  error instanceof HttpError ? !NOT_THE_BATCH.has(error.status) : !(error instanceof ApiError);

/** UTF-8 size without TextEncoder (surrogate pairs counted as 6 instead of 4: only ever too careful). */
function byteLength(s: string): number {
  let n = s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c > 0x7f) n += c > 0x7ff ? 2 : 1;
  }
  return n;
}

/**
 * Next batch in seq order. Its size comes from the failure count of the first operation (stored, so it survives
 * cycles and restarts): every failure blamed on the batch halves it, down to a single operation. Also capped by size.
 */
function takeBatch(db: Db): OutboxRow[] {
  const head = nextBatch(db, 1)[0];
  if (!head) return [];
  const rows = nextBatch(db, Math.max(1, MAX_BATCH >> Math.min(head.attempts, HALVINGS)));
  let bytes = 0;
  const fit = rows.findIndex((r) => (bytes += byteLength(r.payload) + 1) > MAX_BATCH_BYTES);
  return fit === -1 ? rows : rows.slice(0, Math.max(1, fit));
}

/** Restores the server version of a record we lost to a newer change (`superseded`). */
function restoreCurrent(tx: Db, row: OutboxRow, current: unknown): void {
  if (current && typeof current === "object") {
    applyPull(tx, { cursor: null, hasMore: false, resyncRequired: false, deletes: [], serverTime: "", upserts: currentToPull(row.entity as OutboxEntity, current) });
  }
}

/**
 * Sends the outbox in batches of up to 100 (seq order) until it is empty. A connection-type failure rethrows and
 * keeps the batch untouched (same opIds on the next try). A failure blamed on the batch counts an attempt on its
 * operations, retries at once with half the batch and, when a single operation still fails, throws PushFailedError.
 */
export async function pushAll({ db, api, deviceId, now, isStopped }: PushDeps): Promise<PushOutcome> {
  const outcome: PushOutcome = { sent: 0, rejected: 0 };
  for (;;) {
    if (isStopped?.()) return outcome;
    const batch = takeBatch(db);
    if (batch.length === 0) return outcome;
    const sentAt = Date.now();
    let data: PushResponse["data"];
    try {
      data = (await api.post<PushResponse>("/api/sync/push", { deviceId, ops: batch.map((r) => JSON.parse(r.payload) as unknown) })).data;
      const sent = new Set(batch.map((r) => r.opId));
      if (!data.results.some((r) => sent.has(r.opId))) throw new Error("Push response contained no results for the sent operations");
    } catch (error) {
      if (isStopped?.() || !blamesBatch(error)) throw error;
      markAttempt(db, batch.map((r) => r.opId), error instanceof Error ? error.message : String(error));
      if (batch.length > 1) continue;
      throw new PushFailedError(error);
    }
    const byId = new Map(data.results.map((r) => [r.opId, r]));
    db.transaction((tx) => {
      recordServerTime(tx, data.serverTime, sentAt);
      for (const row of batch) {
        const r = byId.get(row.opId);
        if (!r) continue;
        outcome.sent++;
        if (r.status === "rejected") {
          markRejected(tx, row.opId, { code: r.code, error: polishServerMessage(r.error ?? "Odrzucone przez serwer"), current: r.current }, now());
          outcome.rejected++;
        } else {
          markApplied(tx, [row.opId]);
          if (r.status === "superseded") restoreCurrent(tx, row, r.current);
        }
      }
    });
  }
}

/**
 * After a PushFailedError, once a pull in the same cycle proved the server healthy: the first operation, if it was
 * refused with a 4xx and has failed alone PARK_AFTER_ATTEMPTS times, leaves the queue as a rejected issue (the user
 * sees it and can retry or discard it), so the operations behind it are sent again. Returns true when one was parked.
 * Any other failure never parks: the operation stays first and is retried with the engine's backoff.
 */
export function parkStuckOp(db: Db, error: PushFailedError, at: string): boolean {
  if (!error.parkable) return false;
  const head = db.select().from(outbox).where(eq(outbox.state, "pending")).orderBy(asc(outbox.seq)).limit(1).get();
  if (!head || head.attempts < HALVINGS + PARK_AFTER_ATTEMPTS) return false;
  markRejected(db, head.opId, { code: PARKED_CODE, error: `Serwer nie przyjął tej zmiany mimo kilku prób (${error.message})` }, at);
  return true;
}
