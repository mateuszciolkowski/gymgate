import * as userRepo from "./user.repository.js";

/** One goal entry: from this week (number since the shared epoch) on, the user aims at `goal` workouts. */
// A type alias, not an interface: Prisma's JSON input accepts it.
export type WeeklyGoal = { week: number; goal: number };

/**
 * Stored goal history plus a client's change (ADR 026, superseding ADR 025). Clients only change the current week, so
 * the request's last entry is its intent and wins for that week; every other week keeps what the server already has
 * (another client may have set it while this one was offline, also a later week when this request is a late offline
 * push), and weeks the server lacks come from the request (goals adopted from a device).
 */
export function mergeWeeklyGoals(stored: unknown, incoming: readonly WeeklyGoal[]): WeeklyGoal[] {
  const last = incoming[incoming.length - 1];
  if (!last) return [];
  const byWeek = new Map<number, number>();
  for (const g of incoming) if (g.week < last.week) byWeek.set(g.week, g.goal);
  if (Array.isArray(stored)) {
    for (const g of stored as WeeklyGoal[]) if (g.week !== last.week) byWeek.set(g.week, g.goal);
  }
  byWeek.set(last.week, last.goal);
  return [...byWeek].sort(([a], [b]) => a - b).map(([week, goal]) => ({ week, goal }));
}

/** Read, merge and save; both write paths call it inside `runInUserTx`, so the read holds the user-row lock. */
export const saveWeeklyGoals = async (userId: string, incoming: readonly WeeklyGoal[]) => {
  await userRepo.updateWeeklyGoals(userId, mergeWeeklyGoals(await userRepo.findWeeklyGoals(userId), incoming));
};
