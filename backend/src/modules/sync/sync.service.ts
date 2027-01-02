import "../../common/zodLocale.js";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError, BadRequestError, ForbiddenError, NotFoundError } from "../../common/errors.js";
import { runInUserTx } from "../../config/txContext.js";
import * as workoutService from "../workout/workout.service.js";
import * as workoutRepo from "../workout/workout.repository.js";
import { followMerges, isMerged } from "../exercise/exerciseMerges.js";
import { ExerciseService } from "../exercise/exercise.service.js";
import { PlanService, canModify, dayFieldsOf } from "../plan/plan.service.js";
import * as gymService from "../gym/gym.service.js";
import { findById as findGymHead } from "../gym/gym.repository.js";
import * as gymMachineService from "../gym-machine/gymMachine.service.js";
import { findById as findGymMachineHead } from "../gym-machine/gymMachine.repository.js";
import type { UpdateWorkoutDto } from "../workout/workout.schema.js";
import * as repo from "./sync.repository.js";
import { saveWeeklyGoals } from "../user/weeklyGoals.js";
import { saveBodyWeight } from "../user/bodyWeights.js";
import { saveTimedExercise } from "../user/timedExercises.js";
import { saveHintSettings } from "../user/hintSettings.js";
import { saveTrainingSettings } from "../user/trainingSettings.js";
import { coachSentAfter } from "../coach/coach.service.js";
import {
  operationSchema,
  type OpOf,
  type OpResult,
  type Operation,
  type OperationType,
  type PushBody,
} from "./sync.schema.js";

/** `startedAt` older than this is a data error (PLAN 5.5). */
/** A start older than a year is a wrong clock; a phone left offline for weeks still gets its workouts saved. */
export const MAX_START_AGE_MS = 366 * 24 * 60 * 60 * 1000;

interface Ctx {
  userId: string;
  isAdmin: boolean;
  /** Client change time, clamped to server time (a skewed phone clock cannot write the future). */
  at: Date;
  serverNow: Date;
}

type Outcome = "applied" | "superseded";

/** Rejection raised by sync rules themselves (as opposed to the reused services' AppErrors). */
class Reject extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const exerciseService = new ExerciseService();
const planService = new PlanService();

// ---- pure helpers (unit tested) ------------------------------------------------------

export const clampAt = (at: Date, serverNow: Date): Date => (at.getTime() > serverNow.getTime() ? serverNow : at);

/** Newer change wins; equal timestamps apply (PLAN 5.5). */
export const isSuperseded = (at: Date, recordUpdatedAt: Date): boolean => at.getTime() < recordUpdatedAt.getTime();

export const isStartTooOld = (startedAt: Date, serverNow: Date): boolean =>
  serverNow.getTime() - startedAt.getTime() > MAX_START_AGE_MS;

/** Maps an error thrown while applying an operation to a per-operation rejection; null = not ours (5xx). */
export const toRejection = (error: unknown): { code: string; message: string } | null => {
  if (error instanceof Reject) return { code: error.code, message: error.message };
  if (error instanceof NotFoundError) return { code: "not_found", message: error.message };
  if (error instanceof ForbiddenError) return { code: "forbidden", message: error.message };
  if (error instanceof BadRequestError) return { code: "bad_request", message: error.message };
  if (error instanceof AppError) return { code: error.status === 409 ? "conflict" : "bad_request", message: error.message };
  if (error instanceof ZodError) {
    const details = error.issues.map((i) => `${i.path.join(".") || "op"}: ${i.message}`).join("; ");
    return { code: "validation", message: `Nieprawidłowe dane: ${details}` };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return { code: "not_found", message: "Rekord nie istnieje" };
    if (error.code === "P2003") return { code: "bad_request", message: "Powiązany rekord nie istnieje" };
    if (error.code === "P2002") return { code: "conflict", message: "Rekord już istnieje" };
    // Bad data (value too long / out of range / invalid): permanent, so reject the op instead of a 5xx retry loop.
    if (["P2000", "P2006", "P2007", "P2020", "P2033"].includes(error.code)) return { code: "bad_request", message: "Nieprawidłowa wartość" };
  }
  if (error instanceof Prisma.PrismaClientValidationError) return { code: "validation", message: "Nieprawidłowa wartość" };
  return null;
};

const entityOf = (type: string): repo.CurrentEntity => {
  const prefix = type.split(".")[0] as repo.CurrentEntity;
  return repo.CURRENT_ENTITIES.includes(prefix) ? prefix : "workout";
};

// ---- handlers -----------------------------------------------------------------------

const wo = (updatedAt: Date) => ({ updatedAt });

const assertFound = <T>(head: T | null): T => {
  if (!head) throw new NotFoundError("Trening nie znaleziony");
  return head;
};

const workoutHandlers = {
  "workout.create": async (op: OpOf<"workout.create">, c: Ctx): Promise<Outcome> => {
    const existing = await repo.findWorkoutHead(op.id);
    if (existing) {
      if (existing.userId !== c.userId) throw new ForbiddenError("Brak uprawnień do tego treningu");
      return "applied"; // idempotent create
    }

    const startedAt = new Date(op.startedAt);
    if (isStartTooOld(startedAt, c.serverNow)) {
      throw new Reject("stale_start", "Czas startu treningu jest starszy niż rok");
    }
    const createdAt = clampAt(startedAt, c.serverNow);

    // Throws NotFoundError when the plan is not visible to the user (same as POST /api/workouts). A plan deleted while
    // the workout was offline is no reason to lose the workout and its sets: it is saved without the plan.
    const plan = op.workoutPlanId
      ? await planService.planForNewWorkout(op.workoutPlanId, c.userId, op.workoutPlanVersion).catch(async (error: unknown) => {
          if (error instanceof NotFoundError && !(await repo.findPlanHead(op.workoutPlanId!))) return null;
          throw error;
        })
      : null;

    const gym = await gymService.resolveGymLink(c.userId, op);
    await workoutRepo.createWorkout({
      id: op.id,
      workoutDate: new Date(op.workoutDate),
      workoutName: op.workoutName ?? null,
      gymName: gym.gymName ?? null,
      ...gymService.gymRelation(gym, false),
      location: null,
      workoutNotes: null,
      user: { connect: { id: c.userId } },
      ...(plan && { plan: { connect: { id: plan.planId } }, workoutPlanVersion: plan.version }),
      outsideGoal: op.outsideGoal ?? plan?.outsideGoal ?? false,
      createdAt,
      updatedAt: c.at,
    });

    // Single active workout (PLAN 5.5): the workout is always created; the later start is
    // the active one, the earlier stays a DRAFT. No set is ever lost.
    const activeId = (await workoutRepo.getActiveWorkout(c.userId))?.activeWorkoutId ?? null;
    let makeActive = true;
    if (activeId) {
      const active = await repo.findWorkoutHead(activeId);
      if (active && active.status === "DRAFT" && active.createdAt.getTime() > createdAt.getTime()) {
        makeActive = false;
      }
    }
    if (makeActive) await workoutRepo.setActiveWorkout(c.userId, op.id);
    return "applied";
  },

  "workout.update": async (op: OpOf<"workout.update">, c: Ctx): Promise<Outcome> => {
    const head = assertFound(await repo.findWorkoutHead(op.id));
    if (head.userId !== c.userId) throw new ForbiddenError("Brak uprawnień do tego treningu");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";

    const data = {
      ...(op.workoutDate !== undefined && { workoutDate: op.workoutDate }),
      ...(op.workoutName !== undefined && { workoutName: op.workoutName }),
      ...(op.gymName !== undefined && { gymName: op.gymName }),
      ...(op.gymId !== undefined && { gymId: op.gymId }),
      ...(op.workoutNotes !== undefined && { workoutNotes: op.workoutNotes }),
      ...(op.durationSeconds !== undefined && { durationSeconds: op.durationSeconds }),
      ...(op.outsideGoal !== undefined && { outsideGoal: op.outsideGoal }),
      ...(op.startedAt !== undefined && { startedAt: op.startedAt }),
    } as UpdateWorkoutDto;
    await workoutService.updateWorkout(op.id, c.userId, data, wo(c.at));
    return "applied";
  },

  "workout.complete": async (op: OpOf<"workout.complete">, c: Ctx): Promise<Outcome> => {
    const head = assertFound(await repo.findWorkoutHead(op.id));
    if (head.userId !== c.userId) throw new ForbiddenError("Brak uprawnień do tego treningu");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";

    // Rebuilds stats and syncs pending notes through the existing service.
    await workoutService.updateWorkout(
      op.id,
      c.userId,
      { status: "COMPLETED", durationSeconds: op.durationSeconds },
      wo(c.at),
    );
    return "applied";
  },

  // "Wróć do treningu" (ADR 089). Stats are rebuilt and the workout becomes the one in progress in the service.
  "workout.reopen": async (op: OpOf<"workout.reopen">, c: Ctx): Promise<Outcome> => {
    const head = assertFound(await repo.findWorkoutHead(op.id));
    if (head.userId !== c.userId) throw new ForbiddenError("Brak uprawnień do tego treningu");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";
    await workoutService.updateWorkout(op.id, c.userId, { status: "DRAFT" }, wo(c.at));
    return "applied";
  },

  "workout.delete": async (op: OpOf<"workout.delete">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findWorkoutHead(op.id);
    if (!head) return "applied"; // deleting a missing record succeeds
    if (head.userId !== c.userId) throw new ForbiddenError("Brak uprawnień do tego treningu");
    await workoutService.deleteWorkout(op.id, c.userId); // rebuilds stats
    return "applied";
  },

  "workout.skipPlanExercise": async (op: OpOf<"workout.skipPlanExercise">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findWorkoutHead(op.id);
    if (head && head.userId === c.userId && isSuperseded(c.at, head.updatedAt)) return "superseded";
    // Not found / foreign / no plan / exercise not in plan: the service throws the usual errors.
    await workoutService.skipPlanExercise(op.id, c.userId, op.exerciseId, wo(c.at));
    return "applied";
  },
};

const itemHandlers = {
  "item.add": async (op: OpOf<"item.add">, c: Ctx): Promise<Outcome> => {
    const existing = await repo.findItemHead(op.id);
    if (existing) {
      if (existing.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
      return "applied";
    }
    // Same as the PWA path the workout must be the user's own (service: NotFound / Forbidden).
    await workoutService.getWorkoutById(op.workoutId, c.userId);
    if (!(await repo.findCurrent("exercise", op.exerciseId, c.userId))) {
      throw new NotFoundError("Nie znaleziono ćwiczenia");
    }
    await workoutService.addExerciseToWorkout(
      op.workoutId,
      c.userId,
      {
        exerciseId: op.exerciseId,
        orderInWorkout: op.orderInWorkout,
        ...(op.gymMachineId !== undefined && { gymMachineId: op.gymMachineId }),
        ...(op.usualRatio !== undefined && { usualRatio: op.usualRatio }),
        ...(op.supersetGroup !== undefined && { supersetGroup: op.supersetGroup }),
      },
      { id: op.id, createdAt: c.at, updatedAt: c.at },
    );
    return "applied";
  },

  "item.update": async (op: OpOf<"item.update">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findItemHead(op.id);
    if (!head) throw new NotFoundError("Pozycja treningowa nie znaleziona");
    if (head.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";
    // Pending-note sync and stats rebuild (completed workout) happen inside the service.
    await workoutService.updateWorkoutItem(
      op.id,
      c.userId,
      {
        ...(op.notes !== undefined && { notes: op.notes }),
        ...(op.gymMachineId !== undefined && { gymMachineId: op.gymMachineId }),
        ...(op.usualRatio !== undefined && { usualRatio: op.usualRatio }),
        ...(op.supersetGroup !== undefined && { supersetGroup: op.supersetGroup }),
      } as never,
      wo(c.at),
    );
    return "applied";
  },

  "item.delete": async (op: OpOf<"item.delete">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findItemHead(op.id);
    if (!head) return "applied";
    if (head.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await workoutService.deleteWorkoutItem(op.id, c.userId);
    return "applied";
  },
};

const setHandlers = {
  "set.add": async (op: OpOf<"set.add">, c: Ctx): Promise<Outcome> => {
    const existing = await repo.findSetHead(op.id);
    if (existing) {
      if (existing.item.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
      return "applied";
    }
    await workoutService.addSetToWorkoutItem(
      op.itemId,
      c.userId,
      { weight: op.weight, repetitions: op.repetitions, ...(op.durationSeconds != null && { durationSeconds: op.durationSeconds }), ...(op.warmUp && { warmUp: true }), ...(op.repsInReserve != null && { repsInReserve: op.repsInReserve }) },
      { id: op.id, createdAt: c.at, updatedAt: c.at, setNumber: op.setNumber },
    );
    return "applied";
  },

  "set.update": async (op: OpOf<"set.update">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findSetHead(op.id);
    if (!head) throw new NotFoundError("Nie znaleziono serii");
    if (head.item.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";
    await workoutService.updateWorkoutSet(
      op.id,
      c.userId,
      {
        ...(op.weight !== undefined && { weight: op.weight }),
        ...(op.repetitions !== undefined && { repetitions: op.repetitions }),
        ...(op.durationSeconds != null && { durationSeconds: op.durationSeconds }),
        ...(op.warmUp !== undefined && { warmUp: op.warmUp }),
        ...(op.repsInReserve !== undefined && { repsInReserve: op.repsInReserve }),
      },
      wo(c.at),
    );
    return "applied";
  },

  "set.delete": async (op: OpOf<"set.delete">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findSetHead(op.id);
    if (!head) return "applied";
    if (head.item.workout.userId !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await workoutService.deleteWorkoutSet(op.id, c.userId);
    return "applied";
  },
};

const exerciseHandlers = {
  "exercise.create": async (op: OpOf<"exercise.create">, c: Ctx): Promise<Outcome> => {
    if (op.isGlobal && !c.isAdmin) throw new ForbiddenError("Brak uprawnień do tworzenia globalnych ćwiczeń");
    const existing = await repo.findExerciseHead(op.id);
    if (existing) {
      const own = existing.creatorUserId === c.userId || (c.isAdmin && existing.creatorUserId === null);
      if (!own) throw new ForbiddenError("Możesz edytować tylko własne ćwiczenia");
      return "applied";
    }
    await exerciseService.createExercise(
      {
        name: op.name,
        muscleGroups: op.muscleGroups,
        ...(op.primaryMuscleGroups !== undefined && { primaryMuscleGroups: op.primaryMuscleGroups }),
        ...(op.muscles !== undefined && { muscles: op.muscles }),
        ...(op.primaryMuscles !== undefined && { primaryMuscles: op.primaryMuscles }),
        ...(op.equipment !== undefined && { equipment: op.equipment }),
        ...(op.compound !== undefined && { compound: op.compound }),
        ...(op.description != null && { description: op.description }),
        ...(op.isGlobal !== undefined && { isGlobal: op.isGlobal }),
        userId: c.userId,
      },
      { id: op.id, createdAt: c.at, updatedAt: c.at },
    );
    return "applied";
  },

  "exercise.update": async (op: OpOf<"exercise.update">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findExerciseHead(op.id);
    if (!head && (await isMerged(op.id))) return "superseded"; // merged by an admin meanwhile (ADR 123)
    if (!head) throw new NotFoundError("Nie znaleziono ćwiczenia");
    if (!c.isAdmin && head.creatorUserId !== c.userId) {
      throw new ForbiddenError("Możesz edytować tylko własne ćwiczenia");
    }
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";
    await exerciseService.updateExercise(
      op.id,
      {
        ...(op.name !== undefined && { name: op.name }),
        ...(op.muscleGroups !== undefined && { muscleGroups: op.muscleGroups }),
        ...(op.primaryMuscleGroups !== undefined && { primaryMuscleGroups: op.primaryMuscleGroups }),
        ...(op.muscles !== undefined && { muscles: op.muscles }),
        ...(op.primaryMuscles !== undefined && { primaryMuscles: op.primaryMuscles }),
        ...(op.equipment !== undefined && { equipment: op.equipment }),
        ...(op.compound !== undefined && { compound: op.compound }),
        ...(op.description !== undefined && { description: op.description }),
      } as never,
      c.userId,
      c.isAdmin,
      wo(c.at),
    );
    return "applied";
  },

  "exercise.delete": async (op: OpOf<"exercise.delete">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findExerciseHead(op.id);
    if (!head) return "applied";
    // Cascades to workout items, stats and plan items exactly like DELETE /api/exercises/:id.
    await exerciseService.deleteExercise(op.id, c.userId, c.isAdmin);
    return "applied";
  },
};

/** A day added or copied offline before a coach's send (ADR 074). Rejected, not superseded: the phone must not keep a day the server never had. */
const refuseLateDay = async (op: { programId?: string | null | undefined }, c: Ctx): Promise<void> => {
  if (op.programId && (await coachSentAfter.anything(c.userId, op.programId, c.at))) {
    throw new Reject("conflict", "Trener zmienił ten plan w międzyczasie. Dodaj dzień jeszcze raz");
  }
};

const planHandlers = {
  "plan.create": async (op: OpOf<"plan.create">, c: Ctx): Promise<Outcome> => {
    const existing = await repo.findPlanHead(op.id);
    if (existing) {
      if (!canModify(existing, c.userId, c.isAdmin)) throw new ForbiddenError("Możesz edytować tylko własne plany");
      return "applied";
    }
    await refuseLateDay(op, c);
    await planService.createPlan(
      {
        name: op.name,
        ...(op.shortName !== undefined && { shortName: op.shortName }),
        exerciseIds: op.exerciseIds,
        ...(op.alternatives !== undefined && { alternatives: op.alternatives }),
        ...(op.supersetGroups !== undefined && { supersetGroups: op.supersetGroups }),
        isPublic: op.isPublic,
        ...(op.isGlobal !== undefined && { isGlobal: op.isGlobal }),
        ...(op.audience !== undefined && { audience: op.audience }),
        ...dayFieldsOf(op),
      },
      c.userId,
      c.isAdmin,
      { id: op.id, createdAt: c.at, updatedAt: c.at },
    );
    return "applied";
  },

  "plan.update": async (op: OpOf<"plan.update">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findPlanHead(op.id);
    if (!head) throw new NotFoundError("Nie znaleziono planu");
    if (!canModify(head, c.userId, c.isAdmin)) throw new ForbiddenError("Możesz edytować tylko własne plany");
    if (isSuperseded(c.at, head.updatedAt)) return "superseded";
    if (await coachSentAfter.plan(c.userId, head.programId ?? head.id, c.at)) return "superseded";
    await planService.updatePlan(
      op.id,
      {
        ...(op.name !== undefined && { name: op.name }),
        ...(op.shortName !== undefined && { shortName: op.shortName }),
        ...(op.exerciseIds !== undefined && { exerciseIds: op.exerciseIds }),
        ...(op.alternatives !== undefined && { alternatives: op.alternatives }),
        ...(op.supersetGroups !== undefined && { supersetGroups: op.supersetGroups }),
        ...(op.isPublic !== undefined && { isPublic: op.isPublic }),
        ...(op.isGlobal !== undefined && { isGlobal: op.isGlobal }),
        ...(op.audience !== undefined && { audience: op.audience }),
        ...dayFieldsOf(op),
      },
      c.userId,
      c.isAdmin,
      wo(c.at),
    );
    return "applied";
  },

  "plan.newVersion": async (op: OpOf<"plan.newVersion">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findPlanHead(op.id);
    if (!head) throw new NotFoundError("Nie znaleziono planu");
    if (await coachSentAfter.plan(c.userId, head.programId ?? head.id, c.at)) return "superseded";
    // updatedAt never moves back: a later queued plan.update keeps winning over this one.
    const updatedAt = isSuperseded(c.at, head.updatedAt) ? head.updatedAt : c.at;
    await planService.startNewVersion(op.id, c.userId, c.isAdmin, { updatedAt });
    return "applied";
  },

  "plan.delete": async (op: OpOf<"plan.delete">, c: Ctx): Promise<Outcome> => {
    const head = await repo.findPlanHead(op.id);
    if (!head) return "applied";
    if (await coachSentAfter.anything(c.userId, head.programId ?? head.id, c.at)) {
      await repo.resendPlanWorkouts(c.userId, op.id);
      return "superseded";
    }
    await planService.deletePlan(op.id, c.userId, c.isAdmin);
    return "applied";
  },

  "plan.duplicate": async (op: OpOf<"plan.duplicate">, c: Ctx): Promise<Outcome> => {
    const existing = await repo.findPlanHead(op.id);
    if (existing) {
      if (!canModify(existing, c.userId, c.isAdmin)) throw new ForbiddenError("Możesz edytować tylko własne plany");
      return "applied";
    }
    await refuseLateDay(op, c);
    await planService.duplicatePlan(
      op.sourceId,
      c.userId,
      op.name,
      { id: op.id, createdAt: c.at, updatedAt: c.at },
      { programId: op.programId, programName: op.programName, outsideGoal: op.outsideGoal },
    );
    return "applied";
  },

  "plan.favorite": async (op: OpOf<"plan.favorite">, c: Ctx): Promise<Outcome> => {
    await planService.favoritePlan(op.id, c.userId);
    return "applied";
  },

  "plan.unfavorite": async (op: OpOf<"plan.unfavorite">, c: Ctx): Promise<Outcome> => {
    try {
      await planService.unfavoritePlan(op.id, c.userId);
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw error; // nothing to unfavorite
    }
    return "applied";
  },
};

const gymHandlers = {
  "gym.create": async (op: OpOf<"gym.create">, c: Ctx): Promise<Outcome> => {
    await gymService.createGym(op, c, { createdAt: c.at, updatedAt: c.at });
    return "applied";
  },

  "gym.update": async (op: OpOf<"gym.update">, c: Ctx): Promise<Outcome> => {
    const head = await gymService.findVisibleGym(op.id, c.userId);
    if (head && isSuperseded(c.at, head.updatedAt)) return "superseded";
    await gymService.updateGym(op.id, op, c, wo(c.at));
    return "applied";
  },

  "gym.delete": async (op: OpOf<"gym.delete">, c: Ctx): Promise<Outcome> => {
    if (!(await findGymHead(op.id))) return "applied"; // deleting a missing record succeeds
    await gymService.deleteGym(op.id, c);
    return "applied";
  },
};

const gymMachineHandlers = {
  "gymMachine.create": async (op: OpOf<"gymMachine.create">, c: Ctx): Promise<Outcome> => {
    await gymMachineService.createMachine(op, c.userId, { createdAt: c.at, updatedAt: c.at });
    return "applied";
  },

  "gymMachine.update": async (op: OpOf<"gymMachine.update">, c: Ctx): Promise<Outcome> => {
    const head = await findGymMachineHead(op.id);
    if (head?.userId === c.userId && isSuperseded(c.at, head.updatedAt)) return "superseded";
    await gymMachineService.updateMachine(op.id, op, c.userId, wo(c.at)); // missing / foreign: not found
    return "applied";
  },

  "gymMachine.delete": async (op: OpOf<"gymMachine.delete">, c: Ctx): Promise<Outcome> => {
    if (!(await findGymMachineHead(op.id))) return "applied"; // deleting a missing record succeeds
    await gymMachineService.deleteMachine(op.id, c.userId);
    return "applied";
  },
};

const profileHandlers = {
  // Last write wins: `users.updatedAt` also moves with the active workout, so it cannot order this change.
  "profile.setDefaultGym": async (op: OpOf<"profile.setDefaultGym">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await repo.updateUser(c.userId, await gymService.defaultGymRelation(c.userId, op.gymId));
    return "applied";
  },
  "profile.setWeeklyGoals": async (op: OpOf<"profile.setWeeklyGoals">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await saveWeeklyGoals(c.userId, op.weeklyGoals);
    return "applied";
  },
  "profile.setActivePlan": async (op: OpOf<"profile.setActivePlan">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    // An offline choice made before the coach set the active plan must not undo it (ADR 074).
    if (await coachSentAfter.activePlan(c.userId, c.at)) return "superseded";
    // The chosen plan may be gone by now, e.g. deleted by the coach: the server's choice stays.
    if (op.planKey !== null && !(await repo.planKeyExists(op.planKey))) return "superseded";
    await repo.updateUser(c.userId, { activePlanKey: op.planKey });
    return "applied";
  },
  // One day per op, merged into the log (ADR 038).
  "profile.setBodyWeight": async (op: OpOf<"profile.setBodyWeight">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await saveBodyWeight(c.userId, { date: op.date, kg: op.kg });
    return "applied";
  },
  // One exercise per op, merged into the choices (ADR 128).
  "profile.setExerciseTimed": async (op: OpOf<"profile.setExerciseTimed">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await saveTimedExercise(c.userId, { exerciseId: op.exerciseId, timed: op.timed });
    return "applied";
  },
  // Only what changed, merged into the settings (ADR 149).
  "profile.setHintSettings": async (op: OpOf<"profile.setHintSettings">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await saveHintSettings(c.userId, op.hintSettings);
    return "applied";
  },
  // Only what changed, merged into the settings (ADR 173).
  "profile.setTrainingSettings": async (op: OpOf<"profile.setTrainingSettings">, c: Ctx): Promise<Outcome> => {
    if (op.id !== c.userId) throw new ForbiddenError("Brak uprawnień");
    await saveTrainingSettings(c.userId, op.trainingSettings);
    return "applied";
  },
};

type Handlers = { [T in OperationType]: (op: OpOf<T>, c: Ctx) => Promise<Outcome> };

const handlers: Handlers = {
  ...workoutHandlers,
  ...itemHandlers,
  ...setHandlers,
  ...exerciseHandlers,
  ...planHandlers,
  ...gymHandlers,
  ...gymMachineHandlers,
  ...profileHandlers,
};

const run = <T extends OperationType>(op: OpOf<T>, c: Ctx): Promise<Outcome> =>
  (handlers[op.type as T] as (op: OpOf<T>, c: Ctx) => Promise<Outcome>)(op, c);

// ---- pipeline -----------------------------------------------------------------------

const storeResult = (userId: string, deviceId: string, type: string, result: OpResult) =>
  repo.saveOperation({
    opId: result.opId,
    userId,
    deviceId,
    type,
    status: result.status,
    result: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue,
  });

/** A stored `applied` result replays as `duplicate`; rejected / superseded replay unchanged. */
const replayOf = (stored: { result: unknown }): OpResult => {
  const result = stored.result as OpResult;
  return result.status === "applied" ? { ...result, status: "duplicate" } : result;
};

type Envelope = PushBody["ops"][number];

const processOne = async (
  userId: string,
  isAdmin: boolean,
  deviceId: string,
  raw: Envelope,
  serverNow: Date,
): Promise<OpResult> => {
  const opId = raw.opId;
  const type = raw.type;

  // Phase 1: replay check + handler in one transaction that starts with the user-row lock.
  // A rejection (thrown) rolls back everything the handler wrote.
  try {
    return await runInUserTx(userId, async () => {
      const stored = await repo.findOperation(opId);
      if (stored) {
        if (stored.userId !== userId) throw new Reject("forbidden", "Identyfikator operacji jest już zajęty");
        return replayOf(stored);
      }

      const parsed = operationSchema.parse(await followMerges(raw)) as Operation; // ZodError -> rejected (validation)
      const at = clampAt(new Date(parsed.at), serverNow);
      const outcome = await run(parsed, { userId, isAdmin, at, serverNow });

      const result: OpResult = { opId, status: outcome };
      if (outcome === "superseded") result.current = await currentOf(type, parsed, userId);
      await storeResult(userId, deviceId, type, result);
      return result;
    });
  } catch (error) {
    const rejection = toRejection(error);
    if (!rejection) throw error;

    // Phase 2: persist the rejection so a replay returns the same answer.
    return runInUserTx(userId, async () => {
      const stored = await repo.findOperation(opId);
      if (stored) return stored.userId === userId ? replayOf(stored) : unknownOpResult(opId, rejection);

      const id = (raw as { id?: unknown }).id;
      const current = typeof id === "string" ? await repo.findCurrent(entityOf(type), id, userId) : null;
      const result: OpResult = {
        opId,
        status: "rejected",
        code: rejection.code,
        error: rejection.message,
        current: current ?? null,
      };
      await storeResult(userId, deviceId, type, result);
      return result;
    });
  }
};

const unknownOpResult = (opId: string, r: { code: string; message: string }): OpResult => ({
  opId,
  status: "rejected",
  code: r.code,
  error: r.message,
  current: null,
});

const currentOf = async (type: string, op: Operation, userId: string) =>
  (await repo.findCurrent(entityOf(type), op.id, userId)) ?? null;

export const push = async (userId: string, isAdmin: boolean, body: PushBody) => {
  const serverNow = new Date();
  const results: OpResult[] = [];
  // Sequential on purpose: operations of one device depend on each other (item before set).
  for (const raw of body.ops) {
    if (!isKnownType(raw.type)) {
      results.push(await rejectUnknownType(userId, body.deviceId, raw));
      continue;
    }
    results.push(await processOne(userId, isAdmin, body.deviceId, raw, serverNow));
  }
  return { serverTime: serverNow.toISOString(), results };
};

const KNOWN_TYPES = new Set<string>(Object.keys(handlers));
const isKnownType = (type: string) => KNOWN_TYPES.has(type);

const rejectUnknownType = (userId: string, deviceId: string, raw: Envelope) =>
  runInUserTx(userId, async () => {
    const stored = await repo.findOperation(raw.opId);
    if (stored) return stored.userId === userId ? replayOf(stored) : unknownOpResult(raw.opId, { code: "forbidden", message: "Identyfikator operacji jest już zajęty" });
    const result = unknownOpResult(raw.opId, { code: "unknown_type", message: `Nieznany typ operacji: ${raw.type}` });
    await storeResult(userId, deviceId, raw.type, result);
    return result;
  });
