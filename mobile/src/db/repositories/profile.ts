import { eq } from "drizzle-orm";
import type { GoalPeriod } from "../../domain/weeklyStreak";
import { profile } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit } from "./common";

export type Profile = typeof profile.$inferSelect;

/** Columns a login response does not decide. */
type AccountSetting = "activeWorkoutId" | "defaultGymId" | "weeklyGoals";

export function getProfile(db: Db): Profile | null {
  return db.select().from(profile).limit(1).get() ?? null;
}

/** Upserts the signed-in user (from login or pull). Keeps the local active-workout pointer, default gym and weekly goals unless given. */
export function saveProfile(db: Db, p: Omit<Profile, AccountSetting> & Partial<Pick<Profile, AccountSetting>>): void {
  const { activeWorkoutId, defaultGymId, weeklyGoals, ...rest } = p;
  db.insert(profile)
    .values({ ...rest, activeWorkoutId: activeWorkoutId ?? null, defaultGymId: defaultGymId ?? null, weeklyGoals: weeklyGoals ?? null })
    .onConflictDoUpdate({
      target: profile.id,
      set: { ...rest, ...(activeWorkoutId !== undefined && { activeWorkoutId }), ...(defaultGymId !== undefined && { defaultGymId }), ...(weeklyGoals !== undefined && { weeklyGoals }) },
    })
    .run();
}

export function setActiveWorkoutPointer(tx: Db, userId: string, workoutId: string | null): void {
  tx.update(profile).set({ activeWorkoutId: workoutId }).where(eq(profile.id, userId)).run();
}

/** Weekly goals over time (ADR 022); the whole list is sent and the server merges it by week (ADR 026). */
export function setWeeklyGoals(ctx: Ctx, weeklyGoals: GoalPeriod[]): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ weeklyGoals }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setWeeklyGoals", "profile", ctx.userId, { id: ctx.userId, weeklyGoals });
  });
}
