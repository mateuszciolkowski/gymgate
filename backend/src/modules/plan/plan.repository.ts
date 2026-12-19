import { db, runInTx } from "../../config/txContext.js";
import type { Prisma, WorkoutPlanVersion } from "@prisma/client";
import type { PlanTab } from "./plan.schema.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import {
  toSnapshot,
  type PlanSnapshot,
  type PlanSnapshotExercise,
} from "./plan.history.js";

const itemsInclude = {
  items: {
    include: { exercise: true },
    orderBy: { orderInPlan: "asc" as const },
  },
};

function favoritedByInclude(userId: string) {
  return {
    favoritedBy: {
      where: { userId },
      select: { id: true },
    },
  };
}

type PlanWithFavoriteRaw = Prisma.WorkoutPlanGetPayload<{
  include: {
    items: { include: { exercise: true } };
    favoritedBy: { select: { id: true } };
  };
}>;

export type PlanDto = Omit<PlanWithFavoriteRaw, "favoritedBy"> & { isFavorite: boolean };

function toDto(plan: PlanWithFavoriteRaw): PlanDto {
  const { favoritedBy, ...rest } = plan;
  return { ...rest, isFavorite: favoritedBy.length > 0 };
}

function versionData(snapshot: PlanSnapshot) {
  return { ...snapshot, exercises: snapshot.exercises as unknown as Prisma.InputJsonValue };
}

function fromVersionRow(row: WorkoutPlanVersion): PlanSnapshot & { version: number } {
  return {
    version: row.version,
    name: row.name,
    shortName: row.shortName,
    isPublic: row.isPublic,
    exercises: row.exercises as unknown as PlanSnapshotExercise[],
  };
}

export class PlanRepository {
  async findAll(tab: PlanTab, userId: string) {
    const where =
      tab === "mine"
        ? { creatorUserId: userId }
        : tab === "builtin"
          ? { creatorUserId: null }
          : {
              isPublic: true,
              creatorUserId: { not: null },
              NOT: { creatorUserId: userId },
            };

    const plans = await db().workoutPlan.findMany({
      where,
      include: { ...itemsInclude, ...favoritedByInclude(userId) },
      orderBy: { createdAt: "desc" },
    });

    return plans.map(toDto);
  }

  async findById(id: string, userId?: string) {
    const plan = await db().workoutPlan.findUnique({
      where: { id },
      include: {
        ...itemsInclude,
        ...(userId ? favoritedByInclude(userId) : {}),
      },
    });

    if (!plan) return null;
    return userId ? toDto(plan) : plan;
  }

  async create(data: {
    name: string;
    shortName?: string | null | undefined;
    creatorUserId: string | null;
    isPublic: boolean;
    exerciseIds: string[];
    alternatives?: Record<string, string[]> | undefined;
    supersetGroups?: Record<string, string> | undefined;
  }, stamp?: WriteStamp) {
    const plan = await runInTx(async (tx) => {
      const created = await tx.workoutPlan.create({
        data: {
          name: data.name,
          shortName: data.shortName ?? null,
          creatorUserId: data.creatorUserId,
          isPublic: data.isPublic,
          ...(stamp?.id !== undefined && { id: stamp.id }),
          ...(stamp?.createdAt !== undefined && { createdAt: stamp.createdAt }),
          ...(stamp?.updatedAt !== undefined && { updatedAt: stamp.updatedAt }),
          items: {
            create: data.exerciseIds.map((exerciseId, index) => ({
              exerciseId,
              orderInPlan: index,
              alternativeExerciseIds: data.alternatives?.[exerciseId] ?? [],
              supersetGroup: data.supersetGroups?.[exerciseId] ?? null,
            })),
          },
        },
        include: itemsInclude,
      });
      await tx.workoutPlanVersion.create({
        data: { planId: created.id, version: 1, ...versionData(toSnapshot(created)) },
      });
      return created;
    });
    return { ...plan, isFavorite: false };
  }

  async update(
    id: string,
    data: {
      name?: string | undefined;
      shortName?: string | null | undefined;
      creatorUserId?: string | null | undefined;
      isPublic?: boolean | undefined;
      exerciseIds?: string[] | undefined;
      alternatives?: Record<string, string[]> | undefined;
      supersetGroups?: Record<string, string> | undefined;
    },
    userId: string,
    stamp?: WriteStamp,
  ) {
    const plan = await runInTx(async (tx) => {
      const before = await tx.workoutPlan.findUniqueOrThrow({ where: { id }, include: itemsInclude });

      // Without `alternatives` an exercise that stays keeps its own (older clients do not send them).
      const kept = new Map(before.items.map((i) => [i.exerciseId, i.alternativeExerciseIds]));
      const alternativesOf = (exerciseId: string) =>
        data.alternatives ? (data.alternatives[exerciseId] ?? []) : (kept.get(exerciseId) ?? []);
      // Same for superset groups (#341).
      const keptGroups = new Map(before.items.map((i) => [i.exerciseId, i.supersetGroup]));
      const groupOf = (exerciseId: string) =>
        data.supersetGroups ? (data.supersetGroups[exerciseId] ?? null) : (keptGroups.get(exerciseId) ?? null);
      if (data.exerciseIds) {
        await tx.workoutPlanItem.deleteMany({ where: { planId: id } });
        await tx.workoutPlanItem.createMany({
          data: data.exerciseIds.map((exerciseId, index) => ({
            planId: id,
            exerciseId,
            orderInPlan: index,
            alternativeExerciseIds: alternativesOf(exerciseId),
            supersetGroup: groupOf(exerciseId),
          })),
        });
      } else if (data.alternatives || data.supersetGroups) {
        for (const item of before.items) {
          await tx.workoutPlanItem.update({
            where: { id: item.id },
            data: { alternativeExerciseIds: alternativesOf(item.exerciseId), supersetGroup: groupOf(item.exerciseId) },
          });
        }
      }

      const updated = await tx.workoutPlan.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.shortName !== undefined && { shortName: data.shortName }),
          ...(data.creatorUserId !== undefined && { creatorUserId: data.creatorUserId }),
          ...(data.isPublic !== undefined && { isPublic: data.isPublic }),
          ...(stamp?.updatedAt !== undefined && { updatedAt: stamp.updatedAt }),
        },
        include: { ...itemsInclude, ...favoritedByInclude(userId) },
      });

      // A normal edit corrects the current version (ADR 046): its snapshot row follows the plan.
      const snapshot = versionData(toSnapshot(updated));
      await tx.workoutPlanVersion.upsert({
        where: { planId_version: { planId: id, version: updated.currentVersion } },
        create: { planId: id, version: updated.currentVersion, ...snapshot },
        update: snapshot,
      });

      return updated;
    });

    return toDto(plan);
  }

  /** Starts version currentVersion+1 from the plan's present state (ADR 046); the plan's updatedAt moves with it. */
  async startNewVersion(id: string, userId: string, stamp?: Pick<WriteStamp, "updatedAt">) {
    const plan = await runInTx(async (tx) => {
      // A plan that never saved a row for its present version keeps that state as history before moving on.
      const before = await tx.workoutPlan.findUniqueOrThrow({ where: { id }, include: itemsInclude });
      await tx.workoutPlanVersion.upsert({
        where: { planId_version: { planId: id, version: before.currentVersion } },
        create: {
          planId: id,
          version: before.currentVersion,
          createdAt: before.updatedAt,
          ...versionData(toSnapshot(before)),
        },
        update: {},
      });
      const updated = await tx.workoutPlan.update({
        where: { id },
        data: {
          currentVersion: { increment: 1 },
          ...(stamp?.updatedAt !== undefined && { updatedAt: stamp.updatedAt }),
        },
        include: { ...itemsInclude, ...favoritedByInclude(userId) },
      });
      await tx.workoutPlanVersion.create({
        data: { planId: id, version: updated.currentVersion, ...versionData(toSnapshot(updated)) },
      });
      return updated;
    });
    return toDto(plan);
  }

  /** Completed workouts of one user on a plan, with their set counts (history per version). */
  async findPlanWorkouts(planId: string, userId: string) {
    const rows = await db().workout.findMany({
      where: { workoutPlanId: planId, userId, status: "COMPLETED" },
      select: {
        id: true,
        workoutDate: true,
        workoutName: true,
        workoutPlanVersion: true,
        items: { select: { _count: { select: { sets: true } } } },
      },
      orderBy: { workoutDate: "desc" },
    });
    return rows.map(({ items, ...w }) => ({
      ...w,
      setCount: items.reduce((sum, i) => sum + i._count.sets, 0),
    }));
  }

  async findVersions(planId: string) {
    const rows = await db().workoutPlanVersion.findMany({
      where: { planId },
      orderBy: { version: "desc" },
    });
    return rows.map((row) => ({ ...fromVersionRow(row), createdAt: row.createdAt }));
  }

  async delete(id: string) {
    return db().workoutPlan.delete({ where: { id } });
  }

  async findExercisesByIds(ids: string[]) {
    return db().exercise.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, creatorUserId: true },
    });
  }

  async findByCreatorAndName(creatorUserId: string | null, name: string) {
    return db().workoutPlan.findFirst({
      where: { creatorUserId, name },
    });
  }

  async addFavorite(userId: string, planId: string) {
    await db().userFavoritePlan.upsert({
      where: { userId_planId: { userId, planId } },
      create: { userId, planId },
      update: {},
    });
  }

  async removeFavorite(userId: string, planId: string) {
    await db().userFavoritePlan.deleteMany({
      where: { userId, planId },
    });
  }
}
