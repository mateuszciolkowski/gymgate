import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { KINDS, operationActivity, requestActivities, type Activity, type Kind } from "./activity.actions.js";
import * as repo from "./activity.repository.js";
import { journal } from "./activity.start.js";

/** The journal of what people do in both clients (#637, ADR 140). It never delays or fails their request. */

const DAY_MS = 24 * 60 * 60 * 1000;
const notYet = () => Date.now() < journal.starts;
/** The privacy policy promises it. */
const KEEP_MS = 90 * DAY_MS;
/** A request after a longer break is a new visit. */
const VISIT_MS = 30 * 60 * 1000;
/** The panel joins entries into visits, so a page has to hold several. */
const PAGE = 200;

type Client = "PWA" | "APP";
/** Every browser says "Mozilla"; the app's requests come from CFNetwork or okhttp. */
const clientOf = (req: Request): Client => (/Mozilla/i.test(req.headers["user-agent"] ?? "") ? "PWA" : "APP");

// ponytail: in memory, so right after a restart one query per person asks the table instead.
const lastSeen = new Map<string, number>();
let cleanedAt = 0;
const pending = new Set<Promise<void>>();

/** Resolves when everything noticed so far is written; for tests. */
export const activityWritten = async (): Promise<void> => {
  while (pending.size) await Promise.all(pending);
};

const inBackground = (work: () => Promise<void>): void => {
  const done = work()
    .catch((error) => console.error("Activity journal failed:", error))
    .finally(() => pending.delete(done));
  pending.add(done);
};

const isNewVisit = async (userId: string, client: Client, now: number): Promise<boolean> => {
  const key = `${userId}:${client}`;
  const seen = lastSeen.get(key);
  lastSeen.set(key, now);
  if (seen !== undefined) return now - seen > VISIT_MS;
  return !(await repo.openedSince(userId, client, new Date(now - VISIT_MS)));
};

const save = async (userId: string, client: Client, activities: Activity[], known: Map<string, string>): Promise<void> => {
  const now = Date.now();
  if (activities.length) {
    const fresh = await repo.findNames(activities.flatMap((a) => (a.name || !a.about ? [] : [a.about])));
    await repo.addActivities(
      activities.map(({ action, about, name, result, at }) => {
        const label = name ?? (about && (known.get(repo.nameKey(about)) ?? fresh.get(repo.nameKey(about))));
        const details = { ...(label && { name: label }), ...result };
        return { userId, client, action, at: at ?? new Date(now), ...(Object.keys(details).length > 0 && { details: details as Prisma.InputJsonValue }) };
      }),
    );
  }
  if (now - cleanedAt > DAY_MS) {
    cleanedAt = now;
    await repo.dropActivitiesBefore(new Date(now - KEEP_MS));
  }
};

/** Signing in, signing up and links from e-mails: there is no session yet, so the controller says who it was. */
export const recordAccount = (req: Request, userId: string, action: string): void => {
  if (notYet()) return;
  // All of it inside, so that not even reading the request can fail a sign-in.
  inBackground(async () => {
    const client = clientOf(req);
    lastSeen.set(`${userId}:${client}`, Date.now());
    await save(userId, client, [{ action }], new Map());
  });
};

const isPush = (req: Request) => req.method === "POST" && /^\/api\/sync\/push\/?(\?|$)/.test(req.originalUrl);

/** Called once the person is known: notes what the request changes and writes it after a successful answer. */
export const watchActivity = async (req: Request, res: Response, userId: string): Promise<void> => {
  if (notYet()) return;
  const url = req.originalUrl;
  // The panel has its own log; a deleted account takes its journal with it.
  if (!url || /^\/api\/(admin|auth\/account)(\/|\?|$)/.test(url)) return;
  const now = new Date();
  const client = clientOf(req);
  const ops: Record<string, unknown>[] = isPush(req) && Array.isArray(req.body?.ops) ? req.body.ops.slice(0, 100) : [];
  const planned = isPush(req) ? ops.map((op) => ({ opId: op?.opId, activity: operationActivity(op ?? {}, now) })) : requestActivities(req.method, url, req.body).map((activity) => ({ opId: null, activity }));

  // A deleted record has no name afterwards.
  const deleted = planned.flatMap(({ activity: a }) => (/\.delete$/.test(a.action) && a.about ? [a.about] : []));
  const known = deleted.length ? await repo.findNames(deleted).catch(() => new Map<string, string>()) : new Map<string, string>();

  let applied: Set<unknown> | null = null;
  if (planned.length && isPush(req)) {
    const json = res.json.bind(res);
    res.json = (body) => {
      const results: { opId: string; status: string }[] = body?.data?.results ?? [];
      // Not "duplicate": it was written down the first time.
      applied = new Set(results.filter((r) => r.status === "applied").map((r) => r.opId));
      return json(body);
    };
  }
  res.once("finish", () => {
    if (res.statusCode >= 400) return;
    const done = planned
      .filter(({ opId }) => !isPush(req) || applied?.has(opId))
      .map((p) => p.activity)
      // The app also sends what was done offline before the journal began.
      .filter((a) => !a.at || a.at.getTime() >= journal.starts);
    inBackground(async () => {
      const opened: Activity[] = (await isNewVisit(userId, client, now.getTime())) ? [{ action: "app.open", at: now }] : [];
      await save(userId, client, [...opened, ...done], known);
    });
  });
};

export interface ActivityFilter {
  kind?: Kind | undefined;
  client?: Client | undefined;
  from?: string | undefined;
  to?: string | undefined;
  after?: string | undefined;
}

/** The newest first, a page at a time; `next` = pass it as `after` for older ones, null = that is all. */
export const listActivity = async (user: Prisma.UserWhereInput, { kind, client, from, to, after }: ActivityFilter) => {
  const rows = await repo.findActivities(
    {
      user,
      ...(client && { client }),
      ...(kind && { OR: KINDS[kind].map((start) => ({ action: { startsWith: start } })) }),
      at: { gte: new Date(Math.max(from ? Date.parse(from) : 0, Date.now() - KEEP_MS)), ...(to && { lt: new Date(to) }) },
    },
    PAGE + 1,
    after,
  );
  const page = rows.slice(0, PAGE);
  return {
    entries: page.map(({ user: { id, firstName, lastName }, ...entry }) => ({ ...entry, userId: id, userName: `${firstName} ${lastName}`.trim() })),
    next: rows.length > PAGE ? page.at(-1)!.id : null,
  };
};
