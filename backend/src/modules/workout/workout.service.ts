import type {
  CreateWorkoutDto,
  UpdateWorkoutDto,
  AddExerciseToWorkoutDto,
  UpdateWorkoutItemDto,
  CreateWorkoutSetDto,
  UpdateWorkoutSetDto,
  GetWorkoutsQuery,
  GetStatsProgressionQuery,
} from "./workout.schema.js";
import * as workoutRepo from "./workout.repository.js";
import type { WriteStamp } from "./workout.repository.js";
import { changedAt, isOlderChange, queuedUpdate } from "./changeTime.js";
import { Prisma } from "@prisma/client";
import { ExerciseService } from "../exercise/exercise.service.js";
import { PlanService } from "../plan/plan.service.js";
import { gymRelation, resolveGymLink } from "../gym/gym.service.js";
import { ownMachineId } from "../gym-machine/gymMachine.service.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors.js";

type StatsProgressMetric = "maxSetWeight" | "volume";

// P2002 = naruszenie unikalnego klucza (Prisma). Używane do wykrycia wyścigu
// równoległych retry offline-sync na (scope, clientId) — po złapaniu wyjątku
// odczytujemy istniejący rekord zamiast propagować błąd do klienta.
const isUniqueConstraintViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const MAX_START_AGE_MS = 366 * 24 * 60 * 60 * 1000; // as in the sync module

/** Longer than any double tap or slow request, shorter than two workouts can be apart. */
const SAME_START_MS = 60_000;

/**
 * A create that reaches the server over a minute after its start waited on a phone without network. When the running
 * workout began at another moment, they are two workouts: merging them would mix their sets.
 */
export const beganOffline = (startedAt: Date | undefined, runningSince: Date, now = new Date()): boolean =>
  startedAt !== undefined &&
  now.getTime() - startedAt.getTime() > SAME_START_MS &&
  Math.abs(runningSince.getTime() - startedAt.getTime()) > SAME_START_MS;

/** The start sent by the client, never in the future; one older than a year is a wrong clock and is ignored. */
export const startTime = (startedAt: string | undefined, now = new Date()): Date | undefined => {
  if (!startedAt) return undefined;
  const start = new Date(startedAt);
  if (now.getTime() - start.getTime() > MAX_START_AGE_MS) return undefined;
  return start > now ? now : start;
};

export const createWorkout = async (userId: string, data: CreateWorkoutDto) => {
  // Throws NotFoundError when the plan does not exist or is not visible to the user.
  // Prevents attaching a workout to another user's private plan.
  const plan = data.workoutPlanId
    ? await new PlanService().planForNewWorkout(data.workoutPlanId, userId, data.workoutPlanVersion)
    : null;

  const gym = await resolveGymLink(userId, data);
  const createdAt = startTime(data.startedAt);
  const workoutData: Prisma.WorkoutCreateInput = {
    workoutDate: data.workoutDate ? new Date(data.workoutDate) : new Date(),
    workoutName: data.workoutName ?? null,
    gymName: gym.gymName ?? null,
    ...gymRelation(gym, false),
    location: data.location ?? null,
    workoutNotes: data.workoutNotes ?? null,
    user: { connect: { id: userId } },
    ...(plan && { plan: { connect: { id: plan.planId } }, workoutPlanVersion: plan.version }),
    outsideGoal: data.outsideGoal ?? plan?.outsideGoal ?? false,
    ...(data.clientId && { clientId: data.clientId }),
    ...(createdAt && { createdAt }),
    // Created from a queue: the edits queued after it must not look older than it.
    ...(data.changeAgeMs !== undefined && { updatedAt: changedAt(data.changeAgeMs)! }),
  };

  try {
    // Odporne na wyścig: lock wiersza usera serializuje równoległe żądania, więc
    // potrójne tapnięcie / równoległy sync nie tworzy zduplikowanych treningów.
    // Dedupe po clientId (jeśli podany) ma pierwszeństwo nad logiką aktywnego
    // treningu — patrz komentarz w createWorkoutWithActiveGuard.
    const { workout } = await workoutRepo.createWorkoutWithActiveGuard(
      userId,
      workoutData,
      (running) => beganOffline(createdAt, running.createdAt),
    );

    return workout;
  } catch (error) {
    if (data.clientId && isUniqueConstraintViolation(error)) {
      const existing = await workoutRepo.findWorkoutByClientId(userId, data.clientId);
      if (existing) return existing;
    }
    throw error;
  }
};

export const getWorkoutById = async (id: string, userId: string) => {
  const workout = await workoutRepo.findWorkoutById(id);
  if (!workout) {
    throw new NotFoundError("Trening nie znaleziony");
  }
  if (workout.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień do tego treningu");
  }
  return workout;
};

export const getUserWorkouts = async (
  userId: string,
  query?: GetWorkoutsQuery
) => {
  return workoutRepo.findWorkoutsByUser(
    userId,
    query
      ? {
          ...(query.status && { status: query.status }),
          ...(query.limit && { limit: query.limit }),
          ...(query.offset !== undefined && { offset: query.offset }),
        }
      : undefined
  );
};

export const updateWorkout = async (
  id: string,
  userId: string,
  data: UpdateWorkoutDto,
  stamp?: Pick<WriteStamp, "updatedAt">,
) => {
  const existingWorkout = await getWorkoutById(id, userId);
  const madeAt = changedAt(data.changeAgeMs);
  if (isOlderChange(madeAt, existingWorkout.updatedAt)) {
    // The newer name or date stays, but a workout finished offline is never left running.
    if (data.status !== "COMPLETED" || existingWorkout.status === "COMPLETED") return existingWorkout;
    data = { status: data.status, ...(data.durationSeconds !== undefined && { durationSeconds: data.durationSeconds }) };
  }
  const previousStatus = existingWorkout.status;
  const nextStatus = data.status ?? previousStatus;
  const affectedExerciseIds = [
    ...new Set(existingWorkout.items.map((item) => item.exerciseId)),
  ];

  const gym = await resolveGymLink(userId, data, existingWorkout);
  const updateData: Prisma.WorkoutUpdateInput = {
    ...(data.workoutDate && { workoutDate: new Date(data.workoutDate) }),
    ...(data.status && { status: data.status }),
    ...(data.workoutName !== undefined && { workoutName: data.workoutName }),
    ...(gym.gymName !== undefined && { gymName: gym.gymName }),
    ...gymRelation(gym, !!existingWorkout.gymId),
    ...(data.location !== undefined && { location: data.location }),
    ...(data.workoutNotes !== undefined && { workoutNotes: data.workoutNotes }),
    ...(data.durationSeconds !== undefined && { durationSeconds: data.durationSeconds }),
    ...(data.outsideGoal !== undefined && { outsideGoal: data.outsideGoal }),
    ...(data.startedAt && { createdAt: new Date(Math.min(Date.parse(data.startedAt), Date.now())) }),
    ...(stamp?.updatedAt !== undefined ? { updatedAt: stamp.updatedAt } : queuedUpdate(madeAt, existingWorkout.updatedAt)),
  };

  const updatedWorkout = await workoutRepo.updateWorkout(id, updateData);

  if (
    previousStatus !== nextStatus &&
    (previousStatus === "COMPLETED" || nextStatus === "COMPLETED")
  ) {
    for (const exerciseId of affectedExerciseIds) {
      await rebuildExerciseStatsFromCompletedWorkouts(userId, exerciseId);
    }
  }

  if (previousStatus !== "COMPLETED" && nextStatus === "COMPLETED") {
    for (const item of existingWorkout.items) {
      await syncPendingNoteForExercise(userId, item.exerciseId, item.notes ?? null);
    }
  }

  // Only on the transition, and only when the pointer is THIS workout: editing an old
  // completed workout (or completing an older draft) must not drop the active one.
  if (previousStatus !== "COMPLETED" && nextStatus === "COMPLETED") {
    await workoutRepo.clearActiveWorkoutIfMatches(userId, id);
  }

  // "Wróć do treningu" (ADR 089): a finished workout opened again is the one in progress.
  if (previousStatus === "COMPLETED" && nextStatus === "DRAFT") {
    await workoutRepo.setActiveWorkout(userId, id);
  }

  return updatedWorkout;
};

/**
 * Adding an exercise takes its carry-over note (`previousNote`). An exercise removed from a workout that was not
 * finished gives it back, so the next session still shows it (ADR 076: a plan's exercises are all added at the start).
 */
const restoreUnusedNotes = async (
  userId: string,
  status: string,
  items: ReadonlyArray<{ exerciseId: string; previousNote?: string | null }>,
) => {
  if (status === "COMPLETED") return;
  for (const item of items) {
    if (item.previousNote) await workoutRepo.restorePendingExerciseNote(userId, item.exerciseId, item.previousNote);
  }
};

export const deleteWorkout = async (id: string, userId: string) => {
  const workout = await getWorkoutById(id, userId);
  const affectedExerciseIds = [
    ...new Set(workout.items.map((item) => item.exerciseId)),
  ];

  const deletedWorkout = await workoutRepo.deleteWorkout(id);
  await restoreUnusedNotes(userId, workout.status, workout.items);

  for (const exerciseId of affectedExerciseIds) {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, exerciseId);
  }

  return deletedWorkout;
};

/**
 * Machine and superset fields to write on an item: only those sent; another user's or a missing machine becomes null
 * (the item is still saved). Undefined when none was sent.
 */
const itemMachineData = async (
  userId: string,
  data: Pick<AddExerciseToWorkoutDto, "gymMachineId" | "usualRatio" | "supersetGroup">,
): Promise<workoutRepo.ItemMachineData | undefined> => {
  const gymMachineId = await ownMachineId(userId, data.gymMachineId);
  if (gymMachineId === undefined && data.usualRatio === undefined && data.supersetGroup === undefined) return undefined;
  return {
    ...(gymMachineId !== undefined && { gymMachineId }),
    ...(data.usualRatio !== undefined && { usualRatio: data.usualRatio }),
    ...(data.supersetGroup !== undefined && { supersetGroup: data.supersetGroup }),
  };
};

export const addExerciseToWorkout = async (
  workoutId: string,
  userId: string,
  data: AddExerciseToWorkoutDto,
  stamp?: WriteStamp,
) => {
  if (!stamp && data.changeAgeMs !== undefined) stamp = { updatedAt: changedAt(data.changeAgeMs)! };
  const workout = await getWorkoutById(workoutId, userId);

  // Retry of an already applied request: return the existing item. Checked up front because
  // inside a transaction a unique violation would abort it (the catch below is for callers
  // outside one).
  if (data.clientId) {
    const existing = await workoutRepo.findWorkoutItemByClientId(workoutId, data.clientId);
    if (existing) return existing;
  }

  let orderInWorkout = data.orderInWorkout;
  if (!orderInWorkout) {
    const maxOrder = await workoutRepo.getMaxOrderInWorkout(workoutId);
    orderInWorkout = maxOrder + 1;
  }

  const machine = await itemMachineData(userId, data);

  let item;
  try {
    const args = [
      workoutId,
      userId,
      data.exerciseId,
      orderInWorkout,
      data.notes,
      data.clientId,
    ] as const;
    // The stamp / machine arguments are passed only when given, so older calls are unchanged.
    item = machine
      ? await workoutRepo.addExerciseToWorkoutWithPendingNote(...args, stamp, machine)
      : stamp
        ? await workoutRepo.addExerciseToWorkoutWithPendingNote(...args, stamp)
        : await workoutRepo.addExerciseToWorkoutWithPendingNote(...args);
  } catch (error) {
    if (data.clientId && isUniqueConstraintViolation(error)) {
      const existing = await workoutRepo.findWorkoutItemByClientId(
        workoutId,
        data.clientId,
      );
      if (existing) return existing;
    }
    throw error;
  }

  if (workout.status === "COMPLETED") {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, data.exerciseId);
  }

  return workoutRepo.findWorkoutItemById(item.id);
};

export const updateWorkoutItem = async (
  itemId: string,
  userId: string,
  data: UpdateWorkoutItemDto,
  stamp?: Pick<WriteStamp, "updatedAt">,
) => {
  const item = await workoutRepo.findWorkoutItemById(itemId);
  if (!item) {
    throw new NotFoundError("Pozycja treningowa nie znaleziona");
  }

  const workout = await workoutRepo.findWorkoutById(item.workoutId);
  if (workout?.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień");
  }

  const madeAt = changedAt(data.changeAgeMs);
  if (isOlderChange(madeAt, item.updatedAt)) return item;

  const updateData: any = queuedUpdate(madeAt, item.updatedAt);
  if (data.orderInWorkout !== undefined)
    updateData.orderInWorkout = data.orderInWorkout;
  if (data.notes !== undefined) updateData.notes = data.notes ?? null;
  Object.assign(updateData, await itemMachineData(userId, data));
  if (stamp?.updatedAt !== undefined) updateData.updatedAt = stamp.updatedAt;
  const updatedItem = await workoutRepo.updateWorkoutItem(itemId, updateData);

  if (data.notes !== undefined) {
    await syncPendingNoteForExercise(userId, item.exerciseId, data.notes ?? null);
  }

  if (workout.status === "COMPLETED" && data.notes !== undefined) {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, item.exerciseId);
  }

  return updatedItem;
};

export const deleteWorkoutItem = async (itemId: string, userId: string) => {
  const item = await workoutRepo.findWorkoutItemById(itemId);
  if (!item) {
    throw new NotFoundError("Pozycja treningowa nie znaleziona");
  }

  const workout = await workoutRepo.findWorkoutById(item.workoutId);
  if (workout?.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień");
  }

  const deletedItem = await workoutRepo.deleteWorkoutItem(itemId);
  await restoreUnusedNotes(userId, workout.status, [item]);
  if (workout.status === "COMPLETED") {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, item.exerciseId);
  }

  return deletedItem;
};

export const addSetToWorkoutItem = async (
  itemId: string,
  userId: string,
  data: CreateWorkoutSetDto,
  stamp?: WriteStamp & { setNumber?: number },
) => {
  if (!stamp && data.changeAgeMs !== undefined) stamp = { updatedAt: changedAt(data.changeAgeMs)! };
  const item = await workoutRepo.findWorkoutItemById(itemId);
  if (!item) {
    throw new NotFoundError("Pozycja treningowa nie znaleziona");
  }

  const workout = await workoutRepo.findWorkoutById(item.workoutId);
  if (workout?.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień");
  }

  if (data.clientId) {
    const existing = await workoutRepo.findWorkoutSetByClientId(itemId, data.clientId);
    if (existing) return existing;
  }

  // Device-assigned number (sync) wins; otherwise max + 1 as before.
  const setNumber = stamp?.setNumber ?? (await workoutRepo.getMaxSetNumber(itemId)) + 1;

  let createdSet;
  try {
    const { setNumber: _ignored, ...writeStamp } = stamp ?? {};
    const timed = data.durationSeconds != null;
    const args = [itemId, data.weight, timed ? 0 : data.repetitions, setNumber, data.clientId] as const;
    createdSet = timed || data.warmUp || data.repsInReserve != null
      ? await workoutRepo.addSetToWorkoutItem(...args, writeStamp, timed ? data.durationSeconds! : undefined, data.warmUp, data.repsInReserve)
      : stamp
      ? await workoutRepo.addSetToWorkoutItem(...args, writeStamp)
      : await workoutRepo.addSetToWorkoutItem(...args);
  } catch (error) {
    if (data.clientId && isUniqueConstraintViolation(error)) {
      const existing = await workoutRepo.findWorkoutSetByClientId(itemId, data.clientId);
      if (existing) return existing;
    }
    throw error;
  }

  if (workout.status === "COMPLETED") {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, item.exerciseId);
  }

  return createdSet;
};

export const updateWorkoutSet = async (
  setId: string,
  userId: string,
  data: UpdateWorkoutSetDto,
  stamp?: Pick<WriteStamp, "updatedAt">,
) => {
  // Permission checks come before any write (B8): a foreign set must not even get its updatedAt bumped.
  const set = await workoutRepo.findWorkoutSetById(setId);
  if (!set) {
    throw new NotFoundError("Nie znaleziono serii");
  }
  const item = await workoutRepo.findWorkoutItemById(set.itemId);
  if (!item) {
    throw new NotFoundError("Nie znaleziono pozycji treningowej");
  }

  const workout = await workoutRepo.findWorkoutById(item.workoutId);
  if (workout?.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień");
  }

  const madeAt = changedAt(data.changeAgeMs);
  if (isOlderChange(madeAt, set.updatedAt)) return set;

  const updateData: any = queuedUpdate(madeAt, set.updatedAt);
  if (data.weight !== undefined) updateData.weight = data.weight;
  // A set is timed or counted, never both (ADR 128). Repetitions alone, e.g. from an older app, make it a counted one.
  if (data.durationSeconds != null) Object.assign(updateData, { durationSeconds: data.durationSeconds, repetitions: 0 });
  else if (data.repetitions !== undefined) {
    updateData.repetitions = data.repetitions;
    if (set.durationSeconds != null) updateData.durationSeconds = null;
  }
  if (data.warmUp !== undefined) updateData.warmUp = data.warmUp;
  if (data.repsInReserve !== undefined) updateData.repsInReserve = data.repsInReserve;
  if (stamp?.updatedAt !== undefined) updateData.updatedAt = stamp.updatedAt;
  const updatedSet = await workoutRepo.updateWorkoutSet(setId, updateData);
  if (workout.status === "COMPLETED") {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, item.exerciseId);
  }

  return updatedSet;
};

export const deleteWorkoutSet = async (setId: string, userId: string) => {
  const sets = await workoutRepo.findWorkoutSetById(setId);
  if (!sets) {
    throw new NotFoundError("Nie znaleziono serii");
  }
  const item = await workoutRepo.findWorkoutItemById(sets.itemId);
  if (!item) {
    throw new NotFoundError("Nie znaleziono pozycji treningowej");
  }

  const workout = await workoutRepo.findWorkoutById(item.workoutId);
  if (workout?.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień");
  }

  const deletedSet = await workoutRepo.deleteWorkoutSet(setId);
  if (workout.status === "COMPLETED") {
    await rebuildExerciseStatsFromCompletedWorkouts(userId, item.exerciseId);
  }

  return deletedSet;
};

export const getExerciseStatsForUser = async (
  userId: string,
  exerciseId: string
) => {
  return workoutRepo.getExerciseStats(userId, exerciseId);
};

export const getAllUserStats = async (userId: string) => {
  return workoutRepo.getAllUserStats(userId);
};

export const getStatsOverview = async (userId: string) => {
  return workoutRepo.getStatsOverview(userId);
};

export const getExerciseProgression = async (
  userId: string,
  exerciseId: string,
  query: GetStatsProgressionQuery,
) => {
  const metric: StatsProgressMetric = query.metric ?? "maxSetWeight";
  const filters = {
    ...(query.from ? { from: new Date(query.from) } : {}),
    ...(query.to ? { to: new Date(query.to) } : {}),
  };
  const points = await workoutRepo.getExerciseProgression(userId, exerciseId, {
    ...filters,
  });

  return {
    exerciseId,
    metric,
    points: points.filter((point) => point.repetitionsAtMaxSet > 0).map((point) => ({
      workoutId: point.workoutId,
      workoutDate: point.workoutDate,
      maxSetWeight: point.maxSetWeight,
      repetitionsAtMaxSet: point.repetitionsAtMaxSet,
      volume: point.volume,
      value: metric === "volume" ? point.volume : point.maxSetWeight,
    })),
  };
};

export const rebuildExerciseStatsFromCompletedWorkouts = async (
  userId: string,
  exerciseId: string
) => {
  const progression = await workoutRepo.getExerciseProgression(userId, exerciseId);

  if (progression.length === 0) {
    await workoutRepo.deleteExerciseStats(userId, exerciseId);
    return;
  }

  const lastNote = await workoutRepo.getLastWorkoutNote(userId, exerciseId);

  // Weights come from sets of repetitions; workouts with only timed ones still count as done (ADR 128).
  const counted = progression.filter((point) => point.repetitionsAtMaxSet > 0);
  const withReps = counted.length > 0 ? counted : progression;
  const lastPoint = withReps[withReps.length - 1]!;
  const maxPoint = withReps.reduce((currentMax, point) =>
    point.maxSetWeight > currentMax.maxSetWeight || (point.maxSetWeight === currentMax.maxSetWeight && point.repetitionsAtMaxSet > currentMax.repetitionsAtMaxSet) ? point : currentMax
  );

  await workoutRepo.upsertExerciseStats(userId, exerciseId, {
    maxWeight: maxPoint.maxSetWeight,
    maxWeightReps: maxPoint.repetitionsAtMaxSet,
    maxWeightDate: maxPoint.workoutDate,
    lastWeight: lastPoint.maxSetWeight,
    lastReps: lastPoint.repetitionsAtMaxSet,
    lastWorkoutDate: progression[progression.length - 1]!.workoutDate,
    totalWorkouts: progression.length,
    lastNote,
  });
};

const normalizeExerciseNote = (note: string | null | undefined): string | null => {
  if (note === null || note === undefined) {
    return null;
  }

  const normalized = note.trim();
  return normalized.length > 0 ? normalized : null;
};

export const syncPendingNoteForExercise = async (
  userId: string,
  exerciseId: string,
  note: string | null | undefined,
) => {
  const normalized = normalizeExerciseNote(note);
  if (!normalized) {
    await workoutRepo.clearPendingExerciseNote(userId, exerciseId);
    return;
  }

  await workoutRepo.setPendingExerciseNote(userId, exerciseId, normalized);
};

export const getActiveWorkoutId = async (userId: string) => {
  const result = await workoutRepo.getActiveWorkout(userId);
  const activeId = result?.activeWorkoutId;
  if (!activeId) return null;

  // Self-heal: jeśli wskaźnik aktywnego treningu pokazuje na trening, który już
  // nie istnieje albo jest COMPLETED, wyczyść go. Bez tego zakończony (lub
  // usunięty) trening wracałby jako "w trakcie" po ponownym wejściu do aplikacji.
  const workout = await workoutRepo.findWorkoutStatus(activeId);
  if (!workout || workout.status === "COMPLETED") {
    // Czyszczenie warunkowe (tylko gdy wskaźnik nadal == activeId), by nie
    // nadpisać treningu, który równoległy createWorkout właśnie aktywował.
    await workoutRepo.clearActiveWorkoutIfMatches(userId, activeId);
    return null;
  }

  return activeId;
};

export const clearActiveWorkout = async (userId: string) => {
  await workoutRepo.clearActiveWorkout(userId);
};

export const getNextFromPlan = async (workoutId: string, userId: string) => {
  const workout = await workoutRepo.findWorkoutWithPlan(workoutId);
  if (!workout) {
    throw new NotFoundError("Trening nie znaleziony");
  }
  if (workout.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień do tego treningu");
  }

  if (!workout.plan) {
    return {
      planAttached: false,
      finished: false,
      remaining: 0,
      next: null,
    };
  }

  const addedIds = new Set(workout.items.map((i) => i.exerciseId));
  const skippedIds = new Set(workout.skippedPlanExerciseIds);

  const pending = workout.plan.items.filter(
    (item) => !addedIds.has(item.exerciseId) && !skippedIds.has(item.exerciseId),
  );
  const next = pending[0];

  return {
    planAttached: true,
    finished: pending.length === 0,
    remaining: pending.length,
    next: next
      ? {
          exerciseId: next.exerciseId,
          exerciseName: next.exercise.name,
          orderInPlan: next.orderInPlan,
        }
      : null,
  };
};

export const skipPlanExercise = async (
  workoutId: string,
  userId: string,
  exerciseId: string,
  stamp?: Pick<WriteStamp, "updatedAt">,
  changeAgeMs?: number,
) => {
  const workout = await workoutRepo.findWorkoutWithPlan(workoutId);
  if (!workout) {
    throw new NotFoundError("Trening nie znaleziony");
  }
  if (workout.userId !== userId) {
    throw new ForbiddenError("Brak uprawnień do tego treningu");
  }
  // The plan may have changed or gone since the workout started: any exercise the user can see may be skipped.
  if (!workout.plan?.items.some((item) => item.exerciseId === exerciseId)) {
    await new ExerciseService().getExerciseById(exerciseId, userId);
  }

  if (workout.skippedPlanExerciseIds.includes(exerciseId)) {
    return {
      workoutId: workout.id,
      skippedPlanExerciseIds: workout.skippedPlanExerciseIds,
    };
  }

  const next = [...workout.skippedPlanExerciseIds, exerciseId];
  const updatedAt = stamp?.updatedAt ?? queuedUpdate(changedAt(changeAgeMs), workout.updatedAt).updatedAt;
  const updated = updatedAt !== undefined
    ? await workoutRepo.setSkippedPlanExerciseIds(workoutId, next, updatedAt)
    : await workoutRepo.setSkippedPlanExerciseIds(workoutId, next);
  return {
    workoutId: updated.id,
    skippedPlanExerciseIds: updated.skippedPlanExerciseIds,
  };
};
