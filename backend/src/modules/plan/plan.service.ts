import { PlanRepository } from "./plan.repository.js";
import { alternativesIssue, supersetGroupsIssue, type CreatePlanDto, type UpdatePlanDto, type PlanTab } from "./plan.schema.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { toSnapshot, workoutPlanVersionOf } from "./plan.history.js";
import type { WriteStamp } from "../workout/workout.repository.js";

const MAX_COPY_SUFFIX = 999;

// Author edits own plans; admin also edits built-in (creatorUserId = null) ones.
export function canModify(plan: { creatorUserId: string | null }, userId: string, isAdmin: boolean) {
  return plan.creatorUserId === userId || (isAdmin && plan.creatorUserId === null);
}

export class PlanService {
  private repository: PlanRepository;

  constructor() {
    this.repository = new PlanRepository();
  }

  async getAllPlans(tab: PlanTab, userId: string) {
    return this.repository.findAll(tab, userId);
  }

  /**
   * The plan and version a new workout links to. A version the server does not have yet (its plan.newVersion was
   * rejected) is capped at the current one, so the workout stays in the plan history. An id of a built-in
   * "- vN" plan merged away by #338 (a workout queued offline before the deploy) resolves to the merged plan
   * and that version. Otherwise throws NotFoundError like getPlanById.
   */
  async planForNewWorkout(id: string, userId: string, sentVersion?: number | null): Promise<{ planId: string; version: number; outsideGoal: boolean }> {
    try {
      const plan = await this.getPlanById(id, userId);
      return { planId: plan.id, version: Math.min(sentVersion ?? plan.currentVersion, plan.currentVersion), outsideGoal: plan.outsideGoal };
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw error;
      const merged = await this.repository.findMergedPlan(id);
      if (!merged) throw error;
      return { ...merged, outsideGoal: false };
    }
  }

  async getPlanById(id: string, userId: string) {
    const plan = await this.repository.findById(id, userId);

    if (!plan) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    const isOwner = plan.creatorUserId === userId;
    const isBuiltIn = plan.creatorUserId === null;
    const isVisiblePublic = plan.isPublic && plan.creatorUserId !== null;

    if (!isOwner && !isBuiltIn && !isVisiblePublic) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    return plan;
  }

  async createPlan(
    data: CreatePlanDto & { isGlobal?: boolean },
    userId: string,
    isAdmin = false,
    stamp?: WriteStamp,
  ) {
    if (data.isGlobal && !isAdmin) {
      throw new ForbiddenError("Tylko administrator może tworzyć plany globalne");
    }

    const creatorUserId = data.isGlobal && isAdmin ? null : userId;
    const isPublic = data.isGlobal ? true : data.isPublic;

    const issue = alternativesIssue(data.alternatives, data.exerciseIds) ?? supersetGroupsIssue(data.supersetGroups, data.exerciseIds);
    if (issue) throw new BadRequestError(issue);
    await this.assertExercisesExistAndPublic(data.exerciseIds, isPublic);
    await this.assertAlternativesExistAndPublic(data.alternatives, isPublic);
    await this.assertNameAvailable(creatorUserId, data.name);

    const input = {
      name: data.name,
      shortName: data.shortName,
      creatorUserId,
      isPublic,
      exerciseIds: data.exerciseIds,
      alternatives: data.alternatives,
      supersetGroups: data.supersetGroups,
      ...(data.audience !== undefined && { audience: data.audience }),
      ...dayFieldsOf(data),
    };
    return this.runCreateWithUniqueGuard(() =>
      stamp ? this.repository.create(input, stamp) : this.repository.create(input),
    );
  }

  async updatePlan(
    id: string,
    data: UpdatePlanDto & { isGlobal?: boolean },
    userId: string,
    isAdmin = false,
    stamp?: Pick<WriteStamp, "updatedAt">,
  ) {
    const plan = await this.repository.findById(id);

    if (!plan) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    if (!canModify(plan, userId, isAdmin)) {
      throw new ForbiddenError("Możesz edytować tylko własne plany");
    }
    if (data.expectedUpdatedAt && data.expectedUpdatedAt.getTime() !== plan.updatedAt.getTime()) {
      throw new ConflictError("Plan zmienił się w trakcie edycji");
    }

    const nextCreatorUserId =
      data.isGlobal !== undefined
        ? data.isGlobal && isAdmin
          ? null
          : userId
        : plan.creatorUserId;

    // Taken off the ready plans it is an own one again: private unless said otherwise.
    const nextIsPublic = data.isGlobal ? true : (data.isPublic ?? (data.isGlobal === false && plan.creatorUserId === null ? false : plan.isPublic));

    const planExerciseIds = data.exerciseIds ?? plan.items.map((i) => i.exerciseId);
    const issue =
      alternativesIssue(data.alternatives, planExerciseIds) ?? supersetGroupsIssue(data.supersetGroups, planExerciseIds);
    if (issue) throw new BadRequestError(issue);
    if (data.exerciseIds) {
      await this.assertExercisesExistAndPublic(data.exerciseIds, nextIsPublic);
    } else if (nextIsPublic) {
      await this.assertExercisesArePublic(plan.items.map((i) => i.exerciseId));
    }
    if (data.alternatives) {
      await this.assertAlternativesExistAndPublic(data.alternatives, nextIsPublic);
    } else if (nextIsPublic) {
      const kept = plan.items.flatMap((i) => i.alternativeExerciseIds);
      if (kept.length > 0) await this.assertExercisesArePublic([...new Set(kept)]);
    }

    if (data.name && data.name !== plan.name) {
      await this.assertNameAvailable(nextCreatorUserId, data.name);
    }

    const updateData: Parameters<PlanRepository["update"]>[1] = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.shortName !== undefined) updateData.shortName = data.shortName;
    if (data.exerciseIds !== undefined) updateData.exerciseIds = data.exerciseIds;
    if (data.alternatives !== undefined) updateData.alternatives = data.alternatives;
    if (data.supersetGroups !== undefined) updateData.supersetGroups = data.supersetGroups;
    if (data.isPublic !== undefined) updateData.isPublic = data.isPublic;
    if (data.isGlobal !== undefined) {
      updateData.creatorUserId = data.isGlobal && isAdmin ? null : userId;
      updateData.isPublic = nextIsPublic;
    }
    // Absent (older app builds) keeps the stored value (ADR 060).
    if (data.audience !== undefined) updateData.audience = data.audience;
    Object.assign(updateData, dayFieldsOf(data));

    return this.runCreateWithUniqueGuard(() =>
      stamp
        ? this.repository.update(id, updateData, userId, stamp)
        : this.repository.update(id, updateData, userId),
    );
  }

  async deletePlan(id: string, userId: string, isAdmin = false) {
    const plan = await this.repository.findById(id);

    if (!plan) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    if (!canModify(plan, userId, isAdmin)) {
      throw new ForbiddenError("Możesz usuwać tylko własne plany");
    }

    await this.repository.delete(id);
  }

  /** Starts the next version of a plan (ADR 046); same permission as editing it. */
  async startNewVersion(id: string, userId: string, isAdmin = false, stamp?: Pick<WriteStamp, "updatedAt">) {
    const plan = await this.repository.findById(id);

    if (!plan) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    if (!canModify(plan, userId, isAdmin)) {
      throw new ForbiddenError("Możesz tworzyć wersje tylko własnych planów");
    }

    return this.runCreateWithUniqueGuard(() =>
      stamp ? this.repository.startNewVersion(id, userId, stamp) : this.repository.startNewVersion(id, userId),
    );
  }

  /** Versions newest first, each with the user's completed workouts done on it; visible only to whoever can edit the plan. */
  async getPlanHistory(id: string, userId: string, isAdmin = false) {
    const plan = await this.repository.findById(id);

    if (!plan) {
      throw new NotFoundError("Nie znaleziono planu");
    }

    if (!canModify(plan, userId, isAdmin)) {
      throw new ForbiddenError("Możesz przeglądać historię tylko własnych planów");
    }

    const stored = await this.repository.findVersions(id);
    // A plan without a row for its current version (never saved since versions): its present state stands in.
    const versions = stored.some((v) => v.version === plan.currentVersion)
      ? stored
      : [{ version: plan.currentVersion, ...toSnapshot(plan), edits: [], createdAt: plan.updatedAt }, ...stored];
    const workouts = await this.repository.findPlanWorkouts(id, userId);
    const dated = versions.map((v) => ({ version: v.version, createdAt: v.createdAt.toISOString() }));
    const versionOf = (w: (typeof workouts)[number]) =>
      workoutPlanVersionOf({ workoutPlanVersion: w.workoutPlanVersion, workoutDate: w.workoutDate.toISOString() }, dated);

    return versions.map((v) => ({
      ...v,
      isCurrent: v.version === plan.currentVersion,
      workouts: workouts
        .filter((w) => versionOf(w) === v.version)
        .map((w) => ({ id: w.id, workoutDate: w.workoutDate, workoutName: w.workoutName, setCount: w.setCount })),
    }));
  }

  async duplicatePlan(
    id: string,
    userId: string,
    nameOverride?: string,
    stamp?: WriteStamp,
    group?: { programId?: string | undefined; programName?: string | null | undefined; outsideGoal?: boolean | undefined },
  ) {
    const source = await this.getPlanById(id, userId);

    // nameOverride: sync passes the copy name computed on the device.
    let name: string;
    if (nameOverride === undefined) {
      name = await this.findFreeCopyName(userId, source.name);
    } else {
      await this.assertNameAvailable(userId, nameOverride);
      name = nameOverride;
    }

    const input = {
      name,
      creatorUserId: userId,
      isPublic: false,
      // The copy keeps who the plan is for (ADR 060).
      ...(source.audience != null && { audience: source.audience }),
      outsideGoal: group?.outsideGoal ?? source.outsideGoal,
      // Copying a whole plan with days (ADR 065): the copy joins the new group and keeps its day name and order.
      ...(group?.programId !== undefined && {
        programId: group.programId,
        programName: group.programName ?? source.programName,
        dayName: source.dayName,
        dayOrder: source.dayOrder,
        dayOptional: source.dayOptional,
      }),
      exerciseIds: source.items
        .sort((a, b) => a.orderInPlan - b.orderInPlan)
        .map((i) => i.exerciseId),
      alternatives: Object.fromEntries(source.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])),
      supersetGroups: Object.fromEntries(
        source.items.flatMap((i) => (i.supersetGroup ? [[i.exerciseId, i.supersetGroup] as const] : [])),
      ),
    };
    return this.runCreateWithUniqueGuard(() =>
      stamp ? this.repository.create(input, stamp) : this.repository.create(input),
    );
  }

  async favoritePlan(id: string, userId: string) {
    await this.getPlanById(id, userId);
    await this.repository.addFavorite(userId, id);
  }

  async unfavoritePlan(id: string, userId: string) {
    await this.getPlanById(id, userId);
    await this.repository.removeFavorite(userId, id);
  }

  /** Alternatives follow the plan's own rule: they exist, and are public when the plan is (#295). */
  private async assertAlternativesExistAndPublic(alternatives: Record<string, string[]> | undefined, requirePublic: boolean) {
    const ids = [...new Set(Object.values(alternatives ?? {}).flat())];
    if (ids.length > 0) await this.assertExercisesExistAndPublic(ids, requirePublic);
  }

  private async assertExercisesExistAndPublic(exerciseIds: string[], requirePublic: boolean) {
    const exercises = await this.repository.findExercisesByIds(exerciseIds);
    if (exercises.length !== exerciseIds.length) {
      const found = new Set(exercises.map((e) => e.id));
      const missing = exerciseIds.filter((id) => !found.has(id));
      throw new BadRequestError(`Nie znaleziono ćwiczeń: ${missing.join(", ")}`);
    }
    if (requirePublic) {
      const privateOnes = exercises.filter((e) => !isGlobalCreatorId(e.creatorUserId));
      if (privateOnes.length > 0) {
        throw new BadRequestError(
          `Nie można udostępnić planu: zawiera prywatne ćwiczenia (${privateOnes.map((e) => e.name).join(", ")})`,
        );
      }
    }
  }

  private async assertExercisesArePublic(exerciseIds: string[]) {
    const exercises = await this.repository.findExercisesByIds(exerciseIds);
    const privateOnes = exercises.filter((e) => !isGlobalCreatorId(e.creatorUserId));
    if (privateOnes.length > 0) {
      throw new BadRequestError(
        `Nie można udostępnić planu: zawiera prywatne ćwiczenia (${privateOnes.map((e) => e.name).join(", ")})`,
      );
    }
  }

  private async assertNameAvailable(creatorUserId: string | null, name: string) {
    const existing = await this.repository.findByCreatorAndName(creatorUserId, name);
    if (existing) {
      throw new ConflictError(
        creatorUserId
          ? "Plan o tej nazwie już istnieje"
          : "Plan globalny o tej nazwie już istnieje",
      );
    }
  }

  private async findFreeCopyName(userId: string, baseName: string) {
    let candidate = `${baseName} (kopia)`;
    let counter = 2;
    while (await this.repository.findByCreatorAndName(userId, candidate)) {
      if (counter > MAX_COPY_SUFFIX) {
        throw new ConflictError(
          "Nie można utworzyć unikalnej nazwy kopii planu. Zmień nazwę ręcznie",
        );
      }
      candidate = `${baseName} (kopia ${counter})`;
      counter += 1;
    }
    return candidate;
  }

  // Narrowly scoped guard against a race condition between check-name and create.
  // Mapuje Prisma P2002 (unique violation na creatorUserId+name) na 409.
  private async runCreateWithUniqueGuard<T>(op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (err) {
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as { code: string }).code === "P2002"
      ) {
        // P2002 can also come from (planId, version) when two saves of one plan race.
        const target = JSON.stringify((err as { meta?: { target?: unknown } }).meta?.target ?? "name");
        throw new ConflictError(
          target.includes("version")
            ? "Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie"
            : "Plan o tej nazwie już istnieje",
        );
      }
      throw err;
    }
  }
}

/** Day fields of a plan with days (ADR 065) that the request sent; an absent field keeps the stored value. */
export function dayFieldsOf(data: {
  programId?: string | null | undefined;
  programName?: string | null | undefined;
  dayName?: string | null | undefined;
  dayOrder?: number | null | undefined;
  dayOptional?: boolean | undefined;
  outsideGoal?: boolean | undefined;
}) {
  return {
    ...(data.programId !== undefined && { programId: data.programId }),
    ...(data.programName !== undefined && { programName: data.programName }),
    ...(data.dayName !== undefined && { dayName: data.dayName }),
    ...(data.dayOrder !== undefined && { dayOrder: data.dayOrder }),
    ...(data.dayOptional !== undefined && { dayOptional: data.dayOptional }),
    ...(data.outsideGoal !== undefined && { outsideGoal: data.outsideGoal }),
  };
}
