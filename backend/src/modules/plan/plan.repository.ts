import { db, runInTx } from "../../config/txContext.js";
import type { PlanAudience, Prisma, WorkoutPlanVersion } from "@prisma/client";
import type { PlanTab } from "./plan.schema.js";
import type { WriteStamp } from "../workout/workout.repository.js";
import {
  appendEdit,
  toSnapshot,
  type PlanEdit,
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

function fromVersionRow(row: WorkoutPlanVersion): PlanSnapshot & { version: number; edits: PlanEdit[] } {
  return {
    version: row.version,
    edits: (row.edits as unknown as PlanEdit[] | null) ?? [],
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

  /**
   * A built-in "<series> - vN" row that migration 20261218120000 merged away (#338): the plan it became and its
   * version there (same order as the migration), or null. For workouts still queued offline with the old id.
   */
  async findMergedPlan(oldId: string): Promise<{ planId: string; version: number } | null> {
    const rows = await db().$queryRaw<{ planId: string; version: bigint }[]>`
      SELECT p.id AS "planId", s.rn AS version
      FROM (
        SELECT id, regexp_replace(name, ' - v[0-9]+$', '') AS base,
               row_number() OVER (PARTITION BY regexp_replace(name, ' - v[0-9]+$', '')
                                  ORDER BY substring(name from ' - v([0-9]+)$')::numeric, "createdAt", id) AS rn
        FROM "_backup_338_workout_plans"
      ) s
      JOIN "workout_plans" p ON p."creatorUserId" IS NULL AND p.name = s.base
      WHERE s.id = ${oldId}`;
    const row = rows[0];
    return row ? { planId: row.planId, version: Number(row.version) } : null;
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
    /** Who the plan is for (ADR 058, ADR 060); null reads as UNISEX. */
    audience?: PlanAudience | undefined;
    /** Plan with days (ADR 065); undefined keeps the stored value. */
    programId?: string | null | undefined;
    programName?: string | null | undefined;
    dayName?: string | null | undefined;
    dayOrder?: number | null | undefined;
    dayOptional?: boolean | undefined;
    outsideGoal?: boolean | undefined;
  }, stamp?: WriteStamp) {
    const plan = await runInTx(async (tx) => {
      // A day joining a plan has the plan's value (ADR 125), whatever the client sent: older ones send none.
      const sibling = data.programId
        ? await tx.workoutPlan.findFirst({ where: { programId: data.programId, creatorUserId: data.creatorUserId }, select: { outsideGoal: true } })
        : null;
      const outsideGoal = sibling?.outsideGoal ?? data.outsideGoal;
      const created = await tx.workoutPlan.create({
        data: {
          name: data.name,
          shortName: data.shortName ?? null,
          creatorUserId: data.creatorUserId,
          isPublic: data.isPublic,
          ...(data.audience !== undefined && { audience: data.audience }),
          ...(data.programId !== undefined && { programId: data.programId }),
          ...(data.programName !== undefined && { programName: data.programName }),
          ...(data.dayName !== undefined && { dayName: data.dayName }),
          ...(data.dayOrder !== undefined && { dayOrder: data.dayOrder }),
          ...(data.dayOptional !== undefined && { dayOptional: data.dayOptional }),
          ...(outsideGoal !== undefined && { outsideGoal }),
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
      audience?: PlanAudience | undefined;
      /** Plan with days (ADR 065); undefined keeps the stored value. */
      programId?: string | null | undefined;
      programName?: string | null | undefined;
      dayName?: string | null | undefined;
      dayOrder?: number | null | undefined;
      dayOptional?: boolean | undefined;
      outsideGoal?: boolean | undefined;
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
          ...(data.audience !== undefined && { audience: data.audience }),
          ...(data.programId !== undefined && { programId: data.programId }),
          ...(data.programName !== undefined && { programName: data.programName }),
          ...(data.dayName !== undefined && { dayName: data.dayName }),
          ...(data.dayOrder !== undefined && { dayOrder: data.dayOrder }),
          ...(data.dayOptional !== undefined && { dayOptional: data.dayOptional }),
          ...(data.outsideGoal !== undefined && { outsideGoal: data.outsideGoal }),
          // Always written: Prisma leaves @updatedAt alone when only the items change, and sync and a coach's
          // conflict check (ADR 074) compare this time.
          updatedAt: stamp?.updatedAt ?? new Date(),
        },
        include: { ...itemsInclude, ...favoritedByInclude(userId) },
      });

      // One value for the whole plan (ADR 125). Raw SQL leaves the other days' updatedAt alone, so an offline edit of
      // one of them is not refused as older.
      if (data.outsideGoal !== undefined && updated.programId) {
        await tx.$executeRaw`UPDATE "workout_plans" SET "outsideGoal" = ${data.outsideGoal}
          WHERE "programId" = ${updated.programId} AND "creatorUserId" IS NOT DISTINCT FROM ${updated.creatorUserId}
            AND "outsideGoal" <> ${data.outsideGoal}`;
      }

      // A normal edit corrects the current version (ADR 046): its snapshot row follows the plan.
      // ADR 069: a change of its exercises is also logged in the version's edit log.
      const key = { planId_version: { planId: id, version: updated.currentVersion } };
      const current = await tx.workoutPlanVersion.findUnique({ where: key });
      const after = toSnapshot(updated);
      const edits = current
        ? appendEdit(
            current.edits as unknown as PlanEdit[] | null,
            current.exercises as unknown as PlanSnapshotExercise[],
            after.exercises,
            current.createdAt,
            stamp?.updatedAt ?? new Date(),
          )
        : null;
      const snapshot = versionData(after);
      await tx.workoutPlanVersion.upsert({
        where: key,
        create: { planId: id, version: updated.currentVersion, ...snapshot },
        update: { ...snapshot, ...(edits && { edits: edits as unknown as Prisma.InputJsonValue }) },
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
        items: { select: { _count: { select: { sets: { where: { warmUp: false } } } } } },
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
