import type { Prisma } from "@prisma/client";
import { BadRequestError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { runInLongTx } from "../../config/txContext.js";
import { rebuildExerciseStatsFromCompletedWorkouts } from "../workout/workout.service.js";
import { addLog } from "./admin.repository.js";
import { find, toEntry } from "./adminExercise.service.js";
import * as repo from "./exerciseMerge.repository.js";

type PlanItem = Awaited<ReturnType<typeof repo.findPlanItems>>[number];
type Named = { exerciseId: string; name: string };

/**
 * Items of ONE plan after the merge. With both exercises in the plan only the right one's item stays, and the partner of
 * the removed one is no longer in a superset.
 */
export function mergedPlanItems(items: PlanItem[], fromId: string, intoId: string): { removed: PlanItem[]; kept: PlanItem[] } {
  const both = items.some((i) => i.exerciseId === intoId);
  const removed = both ? items.filter((i) => i.exerciseId === fromId) : [];
  const groups = new Set(removed.map((i) => i.supersetGroup).filter(Boolean));
  const kept = items
    .filter((i) => !removed.includes(i))
    .map((i) => {
      const exerciseId = i.exerciseId === fromId ? intoId : i.exerciseId;
      return {
        ...i,
        exerciseId,
        alternativeExerciseIds: [...new Set(i.alternativeExerciseIds.map((a) => (a === fromId ? intoId : a)))].filter((a) => a !== exerciseId),
        supersetGroup: groups.has(i.supersetGroup) ? null : i.supersetGroup,
      };
    });
  return { removed, kept };
}

const mergedList = (list: Named[], fromId: string, into: Named): Named[] => {
  const both = list.some((e) => e.exerciseId === into.exerciseId);
  return list.flatMap((e) => (e.exerciseId !== fromId ? [e] : both ? [] : [into]));
};

const movePlans = async (fromId: string, into: { id: string; name: string }) => {
  const plans = new Map<string, PlanItem[]>();
  for (const item of await repo.findPlanItems(fromId)) plans.set(item.planId, [...(plans.get(item.planId) ?? []), item]);
  for (const items of plans.values()) {
    const { removed, kept } = mergedPlanItems(items, fromId, into.id);
    for (const item of removed) await repo.deletePlanItem(item.id);
    for (const item of kept) {
      const before = items.find((i) => i.id === item.id)!;
      if (JSON.stringify(before) === JSON.stringify(item)) continue;
      await repo.updatePlanItem(item.id, { exerciseId: item.exerciseId, alternativeExerciseIds: item.alternativeExerciseIds, supersetGroup: item.supersetGroup });
    }
  }
  const named = { exerciseId: into.id, name: into.name };
  for (const version of await repo.findVersions(fromId)) {
    const edits = version.edits as unknown as Array<{ at: string; exercises: Named[] }> | null;
    await repo.updateVersion(
      version.id,
      mergedList(version.exercises as unknown as Named[], fromId, named) as unknown as Prisma.InputJsonValue,
      edits && (edits.map((e) => ({ ...e, exercises: mergedList(e.exercises, fromId, named) })) as unknown as Prisma.InputJsonValue),
    );
  }
};

/**
 * Everything that names `fromId` names `intoId` from now on, and the exercise `fromId` is deleted (ADR 123): all or
 * nothing. Only into an exercise that everybody who has the old one can see.
 */
export const mergeExercises = (adminId: string, fromId: string, intoId: string) =>
  runInLongTx(async () => {
    if (fromId === intoId) throw new BadRequestError("Wybierz inne ćwiczenie niż to, które scalasz");
    await find(fromId);
    await find(intoId);
    await repo.lock(await repo.findUserIds(fromId), [fromId, intoId]);
    const from = await find(fromId);
    const into = await find(intoId);
    if (!isGlobalCreatorId(into.creatorUserId) && into.creatorUserId !== from.creatorUserId) {
      throw new BadRequestError("Scalić można tylko z ćwiczeniem globalnym albo z innym ćwiczeniem tej samej osoby");
    }

    const people = await repo.moveWorkouts(fromId, intoId);
    await repo.moveNotes(fromId, intoId);
    await repo.moveTimed(fromId, intoId);
    await repo.moveHints(fromId, intoId);
    await repo.moveTips(fromId, intoId);
    await repo.movePhotos(fromId, intoId);
    await movePlans(fromId, into);
    await repo.remember(fromId, intoId);
    // Last: a phone gets the moved rows before it drops the exercise with everything that still names it.
    await repo.deleteExercise(fromId);
    for (const userId of people) await rebuildExerciseStatsFromCompletedWorkouts(userId, intoId);

    // A shared exercise has no owner: the entry is then about the admin.
    const subject = isGlobalCreatorId(from.creatorUserId) ? adminId : from.creatorUserId!;
    await addLog(adminId, subject, "EXERCISE_MERGED", { exerciseName: `${from.name} → ${into.name}`, fromId, intoId });
    return toEntry(await find(intoId));
  });
