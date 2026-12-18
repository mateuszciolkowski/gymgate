import * as userRepo from "./user.repository.js";

/** One body weight entry: what the user weighed on `date` (local calendar day, YYYY-MM-DD). */
// A type alias, not an interface: Prisma's JSON input accepts it.
export type BodyWeight = { date: string; kg: number };

/** Upper bound of the stored log: ~13 years of daily entries. */
export const MAX_BODY_WEIGHTS = 5000;

/**
 * Stored log plus one client change (ADR 038): `kg` sets the entry of `date`, null removes it. A change carries one day,
 * so two devices that log different days offline never overwrite each other.
 */
export function mergeBodyWeight(stored: unknown, change: { date: string; kg: number | null }): BodyWeight[] {
  const byDate = new Map<string, number>();
  if (Array.isArray(stored)) for (const e of stored as BodyWeight[]) byDate.set(e.date, e.kg);
  if (change.kg === null) byDate.delete(change.date);
  else byDate.set(change.date, change.kg);
  return [...byDate]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-MAX_BODY_WEIGHTS)
    .map(([date, kg]) => ({ date, kg }));
}

/** Read, merge and save; both write paths call it inside `runInUserTx`, so the read holds the user-row lock. */
export const saveBodyWeight = async (userId: string, change: { date: string; kg: number | null }) => {
  await userRepo.updateBodyWeights(userId, mergeBodyWeight(await userRepo.findBodyWeights(userId), change));
};
