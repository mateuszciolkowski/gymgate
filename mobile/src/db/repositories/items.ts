import { eq, max } from "drizzle-orm";
import { workoutItems, workoutSets, exercises, workouts } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { homeGymId, isMachineExercise, lastSetupFor } from "../../domain/machineRatio";
import { emit, NotFoundLocalError } from "./common";
import { machineGymMap } from "./gymMachines";
import { getProfile } from "./profile";
import { syncPendingNote, takePendingNote } from "./notes";
import { requireWorkout } from "./workouts";
import { ValidationError } from "../../domain/validation";

type ItemRow = typeof workoutItems.$inferSelect;

/** The machine an exercise is done on (#304); null machine = the standard one of the workout's gym. */
export interface ItemMachine {
  gymMachineId: string | null;
  usualRatio: boolean;
}

/**
 * The machine a new item of a machine-type exercise starts on (#304): the one of the newest item of the exercise at
 * the workout's gym (lastSetupFor). Undefined for the standard machine, so the item.add op keeps its old shape.
 */
function lastMachineFor(tx: Db, workoutId: string, exerciseId: string): ItemMachine | undefined {
  const exercise = tx.select({ equipment: exercises.equipment }).from(exercises).where(eq(exercises.id, exerciseId)).get();
  if (!isMachineExercise(exercise?.equipment)) return undefined;
  const all = tx.select({ id: workouts.id, status: workouts.status, gymId: workouts.gymId, workoutDate: workouts.workoutDate }).from(workouts).all();
  const items = tx
    .select({ workoutId: workoutItems.workoutId, gymMachineId: workoutItems.gymMachineId, usualRatio: workoutItems.usualRatio })
    .from(workoutItems)
    .where(eq(workoutItems.exerciseId, exerciseId))
    .all();
  const home = homeGymId(getProfile(tx)?.defaultGymId ?? null, all);
  const history = all.map((w) => ({ ...w, items: items.filter((i) => i.workoutId === w.id).map((i) => ({ ...i, exerciseId, sets: [] })) }));
  const gymKey = all.find((w) => w.id === workoutId)?.gymId ?? home;
  const last = lastSetupFor(history, exerciseId, gymKey, workoutId, machineGymMap(tx), home);
  return last.gymMachineId !== null || last.usualRatio ? last : undefined;
}

/**
 * Adds an exercise with NO sets (the first set is a UI draft). The carry-over note moves from
 * pending_notes into `previous_note` in the same transaction (server addExerciseToWorkoutWithPendingNote).
 */
export function addItem(ctx: Ctx, workoutId: string, exerciseId: string, machine?: ItemMachine): ItemRow {
  return act(ctx, (tx, at) => insertItem(ctx, tx, at, workoutId, exerciseId, machine));
}

/** Without `machine` the item starts on the machine last used for the exercise at this gym (every create path). */
function insertItem(ctx: Ctx, tx: Db, at: string, workoutId: string, exerciseId: string, given?: ItemMachine): ItemRow {
  requireWorkout(tx, workoutId);
  if (!tx.select({ id: exercises.id }).from(exercises).where(eq(exercises.id, exerciseId)).get()) {
    throw new NotFoundLocalError("Nie znaleziono ćwiczenia");
  }
  const machine = given ?? lastMachineFor(tx, workoutId, exerciseId);
  const maxOrder =
    tx
      .select({ m: max(workoutItems.orderInWorkout) })
      .from(workoutItems)
      .where(eq(workoutItems.workoutId, workoutId))
      .get()?.m ?? 0;
  const row: ItemRow = {
    id: ctx.newId(),
    workoutId,
    exerciseId,
    orderInWorkout: maxOrder + 1,
    notes: null,
    previousNote: takePendingNote(tx, exerciseId),
    gymMachineId: machine?.gymMachineId ?? null,
    usualRatio: machine?.usualRatio ?? false,
    createdAt: at,
    updatedAt: at,
  };
  tx.insert(workoutItems).values(row).run();
  emit(ctx, tx, at, "item.add", "item", row.id, {
    id: row.id,
    workoutId,
    exerciseId,
    orderInWorkout: row.orderInWorkout,
    ...(machine && { gymMachineId: row.gymMachineId, usualRatio: row.usualRatio }),
  });
  return row;
}

/**
 * "Zamień" (#295): an exercise without sets becomes another choice of its plan slot. One transaction: `item.delete`
 * of the current item, then `item.add` of the chosen exercise at the end of the workout.
 */
export function swapItem(ctx: Ctx, itemId: string, exerciseId: string): ItemRow {
  return act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    if (
      tx
        .select({ id: workoutSets.id })
        .from(workoutSets)
        .where(eq(workoutSets.itemId, itemId))
        .get()
    ) {
      throw new ValidationError("Nie można zamienić ćwiczenia z zapisanymi seriami");
    }
    deleteItemRows(tx, itemId);
    emit(ctx, tx, at, "item.delete", "item", itemId, { id: itemId });
    return insertItem(ctx, tx, at, item.workoutId, exerciseId);
  });
}

/** Every notes change also upserts (or clears) the pending carry-over note, like the server. */
export function updateItemNotes(ctx: Ctx, itemId: string, notes: string | null): void {
  act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    tx.update(workoutItems).set({ notes, updatedAt: at }).where(eq(workoutItems.id, itemId)).run();
    syncPendingNote(tx, ctx.newId, item.exerciseId, notes, at);
    emit(ctx, tx, at, "item.update", "item", itemId, { id: itemId, notes });
  });
}

/** "Zmień maszynę" / "Takie samo przełożenie jak zwykle" (#304): only these two fields are sent. */
export function setItemMachine(ctx: Ctx, itemId: string, machine: ItemMachine): void {
  act(ctx, (tx, at) => {
    requireItem(tx, itemId);
    tx.update(workoutItems).set({ gymMachineId: machine.gymMachineId, usualRatio: machine.usualRatio, updatedAt: at }).where(eq(workoutItems.id, itemId)).run();
    emit(ctx, tx, at, "item.update", "item", itemId, { id: itemId, gymMachineId: machine.gymMachineId, usualRatio: machine.usualRatio });
  });
}

export function deleteItem(ctx: Ctx, itemId: string): void {
  act(ctx, (tx, at) => {
    requireItem(tx, itemId);
    deleteItemRows(tx, itemId);
    emit(ctx, tx, at, "item.delete", "item", itemId, { id: itemId });
  });
}

export function deleteItemRows(tx: Db, itemId: string): void {
  tx.delete(workoutSets).where(eq(workoutSets.itemId, itemId)).run();
  tx.delete(workoutItems).where(eq(workoutItems.id, itemId)).run();
}

export function requireItem(db: Db, id: string): ItemRow {
  const row = db.select().from(workoutItems).where(eq(workoutItems.id, id)).get();
  if (!row) throw new NotFoundLocalError("Pozycja treningowa nie znaleziona");
  return row;
}
