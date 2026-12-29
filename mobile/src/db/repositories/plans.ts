import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, or } from "drizzle-orm";
import type { PlanAudience, WorkoutPlan } from "../../domain/types";
import {
  assertPublicPlanExercises,
  freeCopyName,
  planNameTakenMessage,
  validatePlanExerciseIds,
  validatePlanName,
  ValidationError,
} from "../../domain/validation";
import { exercises, planItems, plans, workouts } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit, inChunks, NotFoundLocalError } from "./common";
import { getProfile } from "./profile";
import { dayRowName, dayTitle, programVersion, versionBumps } from "../../domain/planDays";

export type PlanTab = "mine" | "builtin" | "community";
type PlanRow = typeof plans.$inferSelect;

// ---- reads ----

function hydrate(db: Db, rows: PlanRow[]): WorkoutPlan[] {
  const items = inChunks(
    rows.map((r) => r.id),
    (c) => db.select().from(planItems).where(inArray(planItems.planId, c)).orderBy(asc(planItems.orderInPlan)).all(),
  );
  const ids = [...new Set(items.flatMap((i) => [i.exerciseId, ...i.alternativeExerciseIds]))];
  const exs = new Map(inChunks(ids, (c) => db.select().from(exercises).where(inArray(exercises.id, c)).all()).map((e) => [e.id, e]));
  return rows.map((r) => ({
    ...r,
    items: items
      .filter((i) => i.planId === r.id)
      .map((i) => ({
        ...i,
        alternatives: i.alternativeExerciseIds.flatMap((id) => {
          const e = exs.get(id);
          return e ? [{ id, name: e.name }] : [];
        }),
        exercise: {
          id: i.exerciseId,
          name: exs.get(i.exerciseId)?.name ?? "",
          muscleGroups: exs.get(i.exerciseId)?.muscleGroups ?? [],
          primaryMuscleGroups: exs.get(i.exerciseId)?.primaryMuscleGroups ?? [],
          muscles: exs.get(i.exerciseId)?.muscles ?? [],
          primaryMuscles: exs.get(i.exerciseId)?.primaryMuscles ?? [],
          compound: exs.get(i.exerciseId)?.compound ?? null,
        },
      })),
  }));
}

/** Tabs exactly like GET /api/plans?tab=: own / built-in (creator null) / public plans of others. Newest first. */
export function listPlans(db: Db, tab: PlanTab, userId: string): WorkoutPlan[] {
  const where =
    tab === "mine"
      ? eq(plans.creatorUserId, userId)
      : tab === "builtin"
        ? isNull(plans.creatorUserId)
        : and(eq(plans.isPublic, true), ne(plans.creatorUserId, userId));
  return hydrate(db, db.select().from(plans).where(where).orderBy(desc(plans.createdAt)).all());
}

/** Every plan visible to the user (own, built-in, public of others); the plans screen splits it into tabs like the PWA. */
export function listAllPlans(db: Db): WorkoutPlan[] {
  return hydrate(db, db.select().from(plans).orderBy(desc(plans.createdAt)).all());
}

export function getPlan(db: Db, id: string): WorkoutPlan | null {
  const row = db.select().from(plans).where(eq(plans.id, id)).get();
  return row ? (hydrate(db, [row])[0] ?? null) : null;
}

/** Favorites first then built-in, for the new-workout dropdown. */
export function listPlansForWorkoutPicker(db: Db, userId: string): WorkoutPlan[] {
  const rows = db
    .select()
    .from(plans)
    .where(or(eq(plans.isFavorite, true), isNull(plans.creatorUserId), eq(plans.creatorUserId, userId)))
    .orderBy(desc(plans.isFavorite), desc(plans.createdAt))
    .all();
  return hydrate(db, rows);
}

// ---- writes ----

const canModify = (plan: { creatorUserId: string | null }, userId: string, isAdmin: boolean) =>
  plan.creatorUserId === userId || (isAdmin && plan.creatorUserId === null);

function nameTaken(db: Db, creatorUserId: string | null, name: string, exceptId?: string): boolean {
  const rows = db
    .select({ id: plans.id })
    .from(plans)
    .where(and(creatorUserId === null ? isNull(plans.creatorUserId) : eq(plans.creatorUserId, creatorUserId), eq(plans.name, name)))
    .all();
  return rows.some((r) => r.id !== exceptId);
}

function loadExercises(db: Db, ids: string[]) {
  const found = inChunks(ids, (c) => db.select().from(exercises).where(inArray(exercises.id, c)).all());
  if (found.length !== ids.length) {
    const have = new Set(found.map((e) => e.id));
    throw new ValidationError(`Nie znaleziono ćwiczeń: ${ids.filter((i) => !have.has(i)).join(", ")}`);
  }
  return found;
}

/** Plan exerciseId -> up to 2 other exercise ids (#295), as sent in `plan.create` / `plan.update`. */
export type PlanAlternatives = Record<string, string[]>;

/** Local copy of the server rules (plan.schema.ts alternativesIssue + assertAlternativesExistAndPublic). */
function checkAlternatives(tx: Db, alternatives: PlanAlternatives, exerciseIds: string[], isPublic: boolean): void {
  for (const [exerciseId, ids] of Object.entries(alternatives)) {
    if (!exerciseIds.includes(exerciseId)) throw new ValidationError("Alternatywa dotyczy ćwiczenia spoza planu");
    if (ids.includes(exerciseId)) throw new ValidationError("Ćwiczenie nie może być swoją alternatywą");
    if (ids.length > 2) throw new ValidationError("Ćwiczenie może mieć co najwyżej 2 alternatywy");
    if (new Set(ids).size !== ids.length) throw new ValidationError("Alternatywy nie mogą się powtarzać");
  }
  const exs = loadExercises(tx, [...new Set(Object.values(alternatives).flat())]);
  if (isPublic) assertPublicPlanExercises(exs);
}

/** Plan exerciseId -> superset group id (#341), as sent in `plan.create` / `plan.update`; only exercises in a pair have a key. */
export type PlanSupersetGroups = Record<string, string>;

/** Local copy of the server rule (plan.schema.ts supersetGroupsIssue): groups name plan exercises, two each. */
function checkSupersetGroups(groups: PlanSupersetGroups, exerciseIds: string[]): void {
  const counts = new Map<string, number>();
  for (const [exerciseId, group] of Object.entries(groups)) {
    if (!exerciseIds.includes(exerciseId)) throw new ValidationError("Superseria dotyczy ćwiczenia spoza planu");
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  if ([...counts.values()].some((n) => n !== 2)) throw new ValidationError("Superseria łączy dokładnie dwa ćwiczenia");
}

function writeItems(
  tx: Db,
  ctx: Ctx,
  planId: string,
  exerciseIds: string[],
  alternatives: PlanAlternatives = {},
  supersetGroups: PlanSupersetGroups = {},
): void {
  tx.delete(planItems).where(eq(planItems.planId, planId)).run();
  exerciseIds.forEach((exerciseId, orderInPlan) => {
    tx.insert(planItems)
      .values({ id: ctx.newId(), planId, exerciseId, orderInPlan, alternativeExerciseIds: alternatives[exerciseId] ?? [], supersetGroup: supersetGroups[exerciseId] ?? null })
      .run();
  });
}

/** Plan with days (ADR 065): every field optional; on an edit an omitted one keeps the stored value, null clears it. */
export interface PlanDayInput {
  programId?: string | null;
  programName?: string | null;
  dayName?: string | null;
  dayOrder?: number | null;
  /** Extra day (ADR 070): left out of the rotation. */
  dayOptional?: boolean;
  /** Outside the weekly goal (ADR 125); written to every day of the plan, like on the server. */
  outsideGoal?: boolean;
}

/** The day fields the caller set, for the row and for the queued op. */
function dayFields(input: PlanDayInput) {
  return {
    ...(input.programId !== undefined && { programId: input.programId }),
    ...(input.programName !== undefined && { programName: input.programName }),
    ...(input.dayName !== undefined && { dayName: input.dayName }),
    ...(input.dayOrder !== undefined && { dayOrder: input.dayOrder }),
    ...(input.dayOptional !== undefined && { dayOptional: input.dayOptional }),
    ...(input.outsideGoal !== undefined && { outsideGoal: input.outsideGoal }),
  };
}

/** What the days of the plan already say (ADR 125): a day added or copied into it takes that value. */
function goalOfProgram(tx: Db, programId: string | null | undefined): boolean | undefined {
  if (!programId) return undefined;
  return tx.select({ outsideGoal: plans.outsideGoal }).from(plans).where(eq(plans.programId, programId)).get()?.outsideGoal;
}

export interface CreatePlanInput extends PlanDayInput {
  name: string;
  shortName?: string | null;
  exerciseIds: string[];
  /** Only exercises with alternatives need a key. */
  alternatives?: PlanAlternatives;
  /** Only exercises in a superset pair need a key (#341). */
  supersetGroups?: PlanSupersetGroups;
  isPublic: boolean;
  isGlobal?: boolean;
  /** "Dla kogo" (ADR 060); null reads as UNISEX. */
  audience?: PlanAudience;
}

export function createPlan(ctx: Ctx, input: CreatePlanInput): WorkoutPlan {
  const name = input.name.trim();
  validatePlanName(name);
  validatePlanExerciseIds(input.exerciseIds);
  return act(ctx, (tx, at) => {
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (input.isGlobal && !isAdmin) throw new ValidationError("Tylko administrator może tworzyć plany globalne");
    const creatorUserId = input.isGlobal ? null : ctx.userId;
    const isPublic = input.isGlobal ? true : input.isPublic;
    const exs = loadExercises(tx, input.exerciseIds);
    if (isPublic) assertPublicPlanExercises(exs);
    if (input.alternatives) checkAlternatives(tx, input.alternatives, input.exerciseIds, isPublic);
    if (input.supersetGroups) checkSupersetGroups(input.supersetGroups, input.exerciseIds);
    if (nameTaken(tx, creatorUserId, name)) throw new ValidationError(planNameTakenMessage(creatorUserId === null));

    const id = ctx.newId();
    const shortName = input.shortName?.trim() || null;
    const day = dayFields({ ...input, outsideGoal: goalOfProgram(tx, input.programId) ?? input.outsideGoal });
    tx.insert(plans).values({ id, name, shortName, creatorUserId, isPublic, isFavorite: false, audience: input.audience ?? null, ...day, createdAt: at, updatedAt: at }).run();
    writeItems(tx, ctx, id, input.exerciseIds, input.alternatives, input.supersetGroups);
    emit(ctx, tx, at, "plan.create", "plan", id, {
      id,
      name,
      ...(shortName && { shortName }),
      exerciseIds: input.exerciseIds,
      ...(input.alternatives && { alternatives: input.alternatives }),
      ...(input.supersetGroups && { supersetGroups: input.supersetGroups }),
      isPublic: input.isPublic,
      ...(input.isGlobal && { isGlobal: true }),
      ...(input.audience && { audience: input.audience }),
      ...day,
    });
    // A new day joins its plan at the plan's version (ADR 069): v1 plus one "new version" step per version above it.
    if (input.programId) {
      const days = tx.select({ id: plans.id, currentVersion: plans.currentVersion }).from(plans).where(and(eq(plans.programId, input.programId), ne(plans.id, id))).all();
      const txCtx = { ...ctx, db: tx };
      for (const b of versionBumps([{ id, currentVersion: 1 }], programVersion(days))) for (let n = 0; n < b.times; n++) startPlanVersion(txCtx, id);
    }
    return getPlan(tx, id)!;
  });
}

export interface UpdatePlanInput extends PlanDayInput {
  name?: string;
  shortName?: string | null;
  exerciseIds?: string[];
  /** The full map; omitted, exercises that stay keep their alternatives (like the server). */
  alternatives?: PlanAlternatives;
  /** The full map; `{}` clears every pair, omitted keeps the pairs of exercises that stay (#341). */
  supersetGroups?: PlanSupersetGroups;
  isPublic?: boolean;
  isGlobal?: boolean;
  /** "Dla kogo" (ADR 060); omitted keeps the stored one. */
  audience?: PlanAudience;
}

export function updatePlan(ctx: Ctx, id: string, patch: UpdatePlanInput): WorkoutPlan {
  const name = patch.name?.trim();
  if (name !== undefined) validatePlanName(name);
  if (patch.exerciseIds) validatePlanExerciseIds(patch.exerciseIds);
  return act(ctx, (tx, at) => {
    const plan = tx.select().from(plans).where(eq(plans.id, id)).get();
    if (!plan) throw new NotFoundLocalError("Nie znaleziono planu");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!canModify(plan, ctx.userId, isAdmin)) throw new ValidationError("Możesz edytować tylko własne plany");
    if (patch.isGlobal && !isAdmin) throw new ValidationError("Tylko administrator może tworzyć plany globalne");

    const nextCreator = patch.isGlobal !== undefined ? (patch.isGlobal ? null : ctx.userId) : plan.creatorUserId;
    const nextPublic = patch.isGlobal ? true : (patch.isPublic ?? plan.isPublic);
    const current = tx.select().from(planItems).where(eq(planItems.planId, id)).all();
    if (patch.exerciseIds) {
      const exs = loadExercises(tx, patch.exerciseIds);
      if (nextPublic) assertPublicPlanExercises(exs);
    } else if (nextPublic) {
      assertPublicPlanExercises(loadExercises(tx, current.map((c) => c.exerciseId)));
    }
    if (patch.alternatives) checkAlternatives(tx, patch.alternatives, patch.exerciseIds ?? current.map((c) => c.exerciseId), nextPublic);
    if (patch.supersetGroups) checkSupersetGroups(patch.supersetGroups, patch.exerciseIds ?? current.map((c) => c.exerciseId));
    if (name !== undefined && name !== plan.name && nameTaken(tx, nextCreator, name)) {
      throw new ValidationError(planNameTakenMessage(nextCreator === null));
    }

    const set = {
      ...(name !== undefined && { name }),
      ...(patch.audience && { audience: patch.audience }),
      ...(patch.shortName !== undefined && { shortName: patch.shortName?.trim() || null }),
      ...(patch.isPublic !== undefined && { isPublic: patch.isPublic }),
      ...(patch.isGlobal !== undefined && { creatorUserId: nextCreator, isPublic: true }),
      ...dayFields(patch),
      updatedAt: at,
    };
    tx.update(plans).set(set).where(eq(plans.id, id)).run();
    if (patch.outsideGoal !== undefined && plan.programId) tx.update(plans).set({ outsideGoal: patch.outsideGoal }).where(eq(plans.programId, plan.programId)).run();
    const alternatives = patch.alternatives ?? Object.fromEntries(current.map((c) => [c.exerciseId, c.alternativeExerciseIds]));
    const supersetGroups = patch.supersetGroups ?? Object.fromEntries(current.flatMap((c) => (c.supersetGroup ? [[c.exerciseId, c.supersetGroup]] : [])));
    if (patch.exerciseIds) writeItems(tx, ctx, id, patch.exerciseIds, alternatives, supersetGroups);
    else if (patch.alternatives || patch.supersetGroups) {
      for (const c of current) {
        tx.update(planItems)
          .set({ alternativeExerciseIds: alternatives[c.exerciseId] ?? [], supersetGroup: supersetGroups[c.exerciseId] ?? null })
          .where(eq(planItems.id, c.id))
          .run();
      }
    }
    emit(ctx, tx, at, "plan.update", "plan", id, {
      id,
      ...(name !== undefined && { name }),
      ...(patch.shortName !== undefined && { shortName: set.shortName }),
      ...(patch.exerciseIds && { exerciseIds: patch.exerciseIds }),
      ...(patch.alternatives && { alternatives: patch.alternatives }),
      ...(patch.supersetGroups && { supersetGroups: patch.supersetGroups }),
      ...(patch.isPublic !== undefined && { isPublic: patch.isPublic }),
      ...(patch.isGlobal !== undefined && { isGlobal: patch.isGlobal }),
      ...(patch.audience && { audience: patch.audience }),
      ...dayFields(patch),
    });
    const updated = getPlan(tx, id)!;
    // The user's own edit does apply to the workout running on this day; only a pulled change does not (ADR 074).
    tx.update(workouts).set({ startPlan: updated }).where(and(eq(workouts.workoutPlanId, id), isNotNull(workouts.startPlan))).run();
    return updated;
  });
}

/** "Utwórz nową wersję" (ADR 046): raises the plan's version here at once and queues `plan.newVersion`. Same permission as an edit. */
export function startPlanVersion(ctx: Ctx, id: string): WorkoutPlan {
  return act(ctx, (tx, at) => {
    const plan = tx.select().from(plans).where(eq(plans.id, id)).get();
    if (!plan) throw new NotFoundLocalError("Nie znaleziono planu");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!canModify(plan, ctx.userId, isAdmin)) throw new ValidationError("Możesz tworzyć wersje tylko własnych planów");
    tx.update(plans).set({ currentVersion: plan.currentVersion + 1, updatedAt: at }).where(eq(plans.id, id)).run();
    emit(ctx, tx, at, "plan.newVersion", "plan", id, { id });
    return getPlan(tx, id)!;
  });
}

/** Cascade: plan items; workouts keep existing but lose `workout_plan_id` (server onDelete SetNull). */
export function deletePlan(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    const plan = tx.select().from(plans).where(eq(plans.id, id)).get();
    if (!plan) throw new NotFoundLocalError("Nie znaleziono planu");
    const isAdmin = getProfile(tx)?.isAdmin ?? false;
    if (!canModify(plan, ctx.userId, isAdmin)) throw new ValidationError("Możesz usuwać tylko własne plany");
    deletePlanRows(tx, id);
    emit(ctx, tx, at, "plan.delete", "plan", id, { id });
  });
}

/** Local cascade only (also used when pull applies a delete). */
export function deletePlanRows(tx: Db, id: string): void {
  tx.delete(planItems).where(eq(planItems.planId, id)).run();
  tx.update(workouts).set({ workoutPlanId: null }).where(eq(workouts.workoutPlanId, id)).run();
  tx.delete(plans).where(eq(plans.id, id)).run();
}

/** Private copy named `chosenName` ("Dodaj do moich planów", ADR 058) or "X (kopia)", "X (kopia 2)", ...; sent as `name`. */
export function duplicatePlan(ctx: Ctx, sourceId: string, chosenName?: string, outsideGoal?: boolean): WorkoutPlan {
  return act(ctx, (tx, at) => copyPlan(tx, ctx, at, sourceId, chosenName, undefined, outsideGoal));
}

/**
 * "Dodaj do moich planów" on a plan with days (ADR 065): every day copied into one new plan `programName`, each named
 * "<programName> - <day>" and keeping its day name and order. One transaction: all days or none. `programId`: an own plan
 * that is missing these days.
 */
export function duplicateProgram(ctx: Ctx, dayIds: string[], programName: string, programId: string = ctx.newId(), outsideGoal?: boolean): WorkoutPlan[] {
  return act(ctx, (tx, at) => {
    const group = { programId, programName: programName.trim() };
    return dayIds.map((id) => {
      const source = getPlan(tx, id);
      if (!source) throw new NotFoundLocalError("Nie znaleziono planu");
      return copyPlan(tx, ctx, at, id, dayRowName(group.programName, dayTitle(source)), group, outsideGoal);
    });
  });
}

function copyPlan(tx: Db, ctx: Ctx, at: string, sourceId: string, chosenName?: string, group?: { programId: string; programName: string }, chosenGoal?: boolean): WorkoutPlan {
  const source = getPlan(tx, sourceId);
  if (!source) throw new NotFoundLocalError("Nie znaleziono planu");
  const taken = new Set(tx.select({ n: plans.name }).from(plans).where(eq(plans.creatorUserId, ctx.userId)).all().map((r) => r.n));
  const name = chosenName === undefined ? freeCopyName(source.name, taken) : chosenName.trim();
  if (chosenName !== undefined) {
    if (name.length < 3 || name.length > 100) throw new ValidationError("Nazwa planu musi mieć od 3 do 100 znaków");
    if (taken.has(name)) throw new ValidationError(planNameTakenMessage(false));
  }
  const id = ctx.newId();
  // The copy keeps who the plan is for, like the server (ADR 060).
  const day = group ? { ...group, dayName: source.dayName ?? null, dayOrder: source.dayOrder ?? null } : {};
  const outsideGoal = goalOfProgram(tx, group?.programId) ?? chosenGoal ?? source.outsideGoal ?? false;
  tx.insert(plans).values({ id, name, shortName: null, creatorUserId: ctx.userId, isPublic: false, isFavorite: false, audience: source.audience ?? null, ...day, outsideGoal, createdAt: at, updatedAt: at }).run();
  const items = [...source.items].sort((a, b) => a.orderInPlan - b.orderInPlan);
  // The server copies the alternatives too (plan.service.ts duplicate).
  writeItems(
    tx,
    ctx,
    id,
    items.map((i) => i.exerciseId),
    Object.fromEntries(items.map((i) => [i.exerciseId, i.alternativeExerciseIds ?? []])),
    Object.fromEntries(items.flatMap((i) => (i.supersetGroup ? [[i.exerciseId, i.supersetGroup]] : []))),
  );
  emit(ctx, tx, at, "plan.duplicate", "plan", id, { id, sourceId, name, ...group, outsideGoal });
  return getPlan(tx, id)!;
}

export function setPlanFavorite(ctx: Ctx, id: string, favorite: boolean): void {
  act(ctx, (tx, at) => {
    const plan = tx.select().from(plans).where(eq(plans.id, id)).get();
    if (!plan) throw new NotFoundLocalError("Nie znaleziono planu");
    if (plan.isFavorite === favorite) return;
    tx.update(plans).set({ isFavorite: favorite }).where(eq(plans.id, id)).run();
    emit(ctx, tx, at, favorite ? "plan.favorite" : "plan.unfavorite", "plan", id, { id });
  });
}
