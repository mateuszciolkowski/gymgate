import { eq } from "drizzle-orm";
import { applyBodyWeight, parseBodyWeights } from "../../domain/bodyWeight";
import { joinHintChanges, type HintChange } from "../../domain/hintSettings";
import type { TrainingChange } from "../../domain/trainingSettings";
import type { GoalPeriod } from "../../domain/weeklyStreak";
import { profile } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit } from "./common";

export type Profile = typeof profile.$inferSelect;

/** Columns a login response does not decide. */
type AccountSetting = "activeWorkoutId" | "defaultGymId" | "weeklyGoals" | "bodyWeights" | "activePlanKey" | "timedExercises" | "hintSettings" | "trainingSettings" | "coachTips";

export function getProfile(db: Db): Profile | null {
  return db.select().from(profile).limit(1).get() ?? null;
}

/** Upserts the signed-in user (from login or pull). Keeps the local active-workout pointer, default gym, weekly goals, body weights, active plan, timed exercises and hint settings unless given. */
export function saveProfile(db: Db, p: Omit<Profile, AccountSetting> & Partial<Pick<Profile, AccountSetting>>): void {
  const { activeWorkoutId, defaultGymId, weeklyGoals, bodyWeights, activePlanKey, timedExercises, hintSettings, trainingSettings, coachTips, ...rest } = p;
  db.insert(profile)
    .values({ ...rest, activeWorkoutId: activeWorkoutId ?? null, defaultGymId: defaultGymId ?? null, weeklyGoals: weeklyGoals ?? null, bodyWeights: bodyWeights ?? null, activePlanKey: activePlanKey ?? null, timedExercises: timedExercises ?? null, hintSettings: hintSettings ?? null, trainingSettings: trainingSettings ?? null, coachTips: coachTips ?? null })
    .onConflictDoUpdate({
      target: profile.id,
      set: { ...rest, ...(activeWorkoutId !== undefined && { activeWorkoutId }), ...(defaultGymId !== undefined && { defaultGymId }), ...(weeklyGoals !== undefined && { weeklyGoals }),
        ...(bodyWeights !== undefined && { bodyWeights }), ...(activePlanKey !== undefined && { activePlanKey }), ...(timedExercises !== undefined && { timedExercises }), ...(hintSettings !== undefined && { hintSettings }), ...(trainingSettings !== undefined && { trainingSettings }), ...(coachTips !== undefined && { coachTips }),
      },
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

/** One day of the body weight log (ADR 038): kg sets that day, null removes it; the server merges it by day. */
export function setBodyWeight(ctx: Ctx, date: string, kg: number | null): void {
  act(ctx, (tx, at) => {
    const current = parseBodyWeights(getProfile(tx)?.bodyWeights);
    tx.update(profile).set({ bodyWeights: applyBodyWeight(current, { date, kg }) }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setBodyWeight", "profile", ctx.userId, { id: ctx.userId, date, kg });
  });
}

/** The active plan (ADR 067): a `planKey` (programId or one-day plan id); null clears it. */
export function setActivePlan(ctx: Ctx, planKey: string | null): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ activePlanKey: planKey }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setActivePlan", "profile", ctx.userId, { id: ctx.userId, planKey });
  });
}

/** How this person measures one exercise (ADR 128): true = time, false = repetitions; the server merges it by exercise. */
export function setExerciseTimed(ctx: Ctx, exerciseId: string, timed: boolean): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ timedExercises: { ...getProfile(tx)?.timedExercises, [exerciseId]: timed } }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setExerciseTimed", "profile", ctx.userId, { id: ctx.userId, exerciseId, timed });
  });
}

/** Changed settings of the weight hints (ADR 149); the server merges them into the account's. */
export function setHintSettings(ctx: Ctx, change: HintChange): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ hintSettings: joinHintChanges(getProfile(tx)?.hintSettings ?? null, change) }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setHintSettings", "profile", ctx.userId, { id: ctx.userId, hintSettings: change });
  });
}

/** Changed training settings (ADR 173); the server merges them into the account's. */
export function setTrainingSettings(ctx: Ctx, change: TrainingChange): void {
  act(ctx, (tx, at) => {
    tx.update(profile).set({ trainingSettings: { ...getProfile(tx)?.trainingSettings, ...change } }).where(eq(profile.id, ctx.userId)).run();
    emit(ctx, tx, at, "profile.setTrainingSettings", "profile", ctx.userId, { id: ctx.userId, trainingSettings: change });
  });
}
