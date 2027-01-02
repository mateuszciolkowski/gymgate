import { desc, eq, isNotNull } from "drizzle-orm";
import { ValidationError } from "../../domain/validation";
import { gymMachines, gyms, profile, workouts } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit } from "./common";
import { deleteMachineRows } from "./gymMachines";
import { getProfile } from "./profile";

export type Gym = typeof gyms.$inferSelect;

export function listGyms(db: Db): Gym[] {
  return db.select().from(gyms).all();
}

export function getGym(db: Db, id: string): Gym | null {
  return db.select().from(gyms).where(eq(gyms.id, id)).get() ?? null;
}

export function getDefaultGym(db: Db): Gym | null {
  const id = getProfile(db)?.defaultGymId;
  return id ? getGym(db, id) : null;
}

/** Gyms of the latest workouts, newest first, for the empty search. */
export function recentGymIds(db: Db): string[] {
  const rows = db.select({ id: workouts.gymId }).from(workouts).where(isNotNull(workouts.gymId)).orderBy(desc(workouts.workoutDate)).all();
  return [...new Set(rows.map((r) => r.id as string))].slice(0, 5);
}

/** What `typedGyms` groups, newest first (#633). */
export const workoutGyms = (db: Db) =>
  db.select({ id: workouts.id, gymId: workouts.gymId, gymName: workouts.gymName }).from(workouts).orderBy(desc(workouts.workoutDate)).all();

export interface CreateGymInput {
  name: string;
  street?: string;
  city?: string;
  /** Admin only: visible to everyone. */
  isGlobal?: boolean;
}

export function createGym(ctx: Ctx, input: CreateGymInput): Gym {
  const name = input.name.trim();
  if (!name) throw new ValidationError("Podaj nazwę siłowni");
  if (input.isGlobal && !getProfile(ctx.db)?.isAdmin) throw new ValidationError("Brak uprawnień do dodawania siłowni dla wszystkich");
  return act(ctx, (tx, at) => {
    const street = input.street?.trim() || null;
    const city = input.city?.trim() || null;
    const row: Gym = { id: ctx.newId(), name, street, city, latitude: null, longitude: null, website: null, creatorUserId: input.isGlobal ? null : ctx.userId, createdAt: at, updatedAt: at };
    tx.insert(gyms).values(row).run();
    emit(ctx, tx, at, "gym.create", "gym", row.id, { id: row.id, name, ...(street && { street }), ...(city && { city }), ...(input.isGlobal && { isGlobal: true }) });
    return row;
  });
}

/** The own gym as the user may change it; a shared one only the admin changes, in the PWA's panel. */
function ownGym(tx: Db, ctx: Ctx, id: string): Gym {
  const gym = getGym(tx, id);
  if (gym?.creatorUserId !== ctx.userId) throw new ValidationError("Możesz zmieniać tylko własne siłownie");
  return gym;
}

export function updateGym(ctx: Ctx, id: string, input: { name: string; street: string; city: string }): void {
  const name = input.name.trim();
  if (!name) throw new ValidationError("Podaj nazwę siłowni");
  act(ctx, (tx, at) => {
    const gym = ownGym(tx, ctx, id);
    const [street, city] = [input.street.trim() || null, input.city.trim() || null];
    // Another address is another place: the pin of the old one goes.
    const moved = street !== gym.street || city !== gym.city;
    const change = { name, street, city, ...(moved && { latitude: null, longitude: null }) };
    tx.update(gyms).set({ ...change, updatedAt: at }).where(eq(gyms.id, id)).run();
    emit(ctx, tx, at, "gym.update", "gym", id, { id, ...change });
  });
}

export function deleteGym(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    ownGym(tx, ctx, id);
    deleteGymRows(tx, id);
    emit(ctx, tx, at, "gym.delete", "gym", id, { id });
  });
}

export function setDefaultGym(ctx: Ctx, gymId: string | null): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ defaultGymId: gymId }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setDefaultGym", "profile", ctx.userId, { id: ctx.userId, gymId });
  });
}

/** Removes a gym like the server does: workouts keep `gymName` and lose the link; its machines go (items lose theirs). */
export function deleteGymRows(tx: Db, id: string): void {
  for (const m of tx.select({ id: gymMachines.id }).from(gymMachines).where(eq(gymMachines.gymId, id)).all()) deleteMachineRows(tx, m.id);
  tx.update(workouts).set({ gymId: null }).where(eq(workouts.gymId, id)).run();
  tx.update(profile).set({ defaultGymId: null }).where(eq(profile.defaultGymId, id)).run();
  tx.delete(gyms).where(eq(gyms.id, id)).run();
}
