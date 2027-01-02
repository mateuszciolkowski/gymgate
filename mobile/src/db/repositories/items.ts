import { asc, eq, max } from "drizzle-orm";
import { gyms, workoutItems, workoutSets, exercises, workouts } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { exercisesToAdd, supersetCandidates, supersetRole } from "../../domain/superset";
import { sameChain } from "../../domain/gymSearch";
import { homeGymId, isMachineExercise, lastSetupFor } from "../../domain/machineRatio";
import { emit, NotFoundLocalError } from "./common";
import { machineOfWorkout } from "../../domain/myMachines";
import { listMachines, machineGymMap } from "./gymMachines";
import { getProfile } from "./profile";
import { restorePendingNote, syncPendingNote, takePendingNote } from "./notes";
import { planOfWorkout, requireWorkout } from "./workouts";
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
  const exercise = tx.select({ id: exercises.id, name: exercises.name, equipment: exercises.equipment }).from(exercises).where(eq(exercises.id, exerciseId)).get();
  if (!exercise || !isMachineExercise(exercise.equipment)) return undefined;
  const all = tx.select({ id: workouts.id, status: workouts.status, gymId: workouts.gymId, workoutDate: workouts.workoutDate }).from(workouts).all();
  const items = tx
    .select({ workoutId: workoutItems.workoutId, gymMachineId: workoutItems.gymMachineId, usualRatio: workoutItems.usualRatio })
    .from(workoutItems)
    .where(eq(workoutItems.exerciseId, exerciseId))
    .all();
  const home = homeGymId(getProfile(tx)?.defaultGymId ?? null, all);
  const history = all.map((w) => ({ ...w, items: items.filter((i) => i.workoutId === w.id).map((i) => ({ ...i, exerciseId, sets: [] })) }));
  const gymKey = all.find((w) => w.id === workoutId)?.gymId ?? home;
  const nameOf = (id: string) => tx.select({ name: gyms.name }).from(gyms).where(eq(gyms.id, id)).get()?.name;
  const isBranch = (id: string) => gymKey !== null && id !== gymKey && sameChain(nameOf(id), nameOf(gymKey));
  const here = tx.select({ gymMachineId: workoutItems.gymMachineId, orderInWorkout: workoutItems.orderInWorkout }).from(workoutItems).where(eq(workoutItems.workoutId, workoutId)).all();
  const last = lastSetupFor(history, exerciseId, gymKey, workoutId, machineGymMap(tx), home, isBranch, machineOfWorkout(here, listMachines(tx), exercise));
  return last.gymMachineId !== null || last.usualRatio ? last : undefined;
}

/**
 * Adds an exercise with NO sets (the first set is a UI draft). The carry-over note moves from
 * pending_notes into `previous_note` in the same transaction (server addExerciseToWorkoutWithPendingNote).
 */
export function addItem(ctx: Ctx, workoutId: string, exerciseId: string, machine?: ItemMachine, supersetGroup: string | null = null): ItemRow {
  return act(ctx, (tx, at) => insertItem(ctx, tx, at, workoutId, exerciseId, machine, supersetGroup));
}

/** Without `machine` the item starts on the machine last used for the exercise at this gym (every create path). */
function insertItem(ctx: Ctx, tx: Db, at: string, workoutId: string, exerciseId: string, given?: ItemMachine, supersetGroup: string | null = null, order?: number): ItemRow {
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
    orderInWorkout: order ?? maxOrder + 1,
    notes: null,
    previousNote: takePendingNote(tx, exerciseId),
    gymMachineId: machine?.gymMachineId ?? null,
    usualRatio: machine?.usualRatio ?? false,
    supersetGroup,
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
    ...(supersetGroup && { supersetGroup }),
  });
  return row;
}

/**
 * "Zamień" (#295): an exercise without sets becomes another choice of its plan slot. One transaction: `item.delete`
 * of the current item, then `item.add` of the chosen exercise in its place.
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
    // The alternative takes the plan slot's pairing; the partner is added when it is not in the workout (#341).
    return addWithPair(ctx, tx, at, item.workoutId, exerciseId, false, item.orderInWorkout)[0]!;
  });
}

/** Every notes change also upserts (or clears) the pending carry-over note, like the server. */
/** False once the exercise or its workout was deleted: a note saved as its card goes away then has nowhere to go. */
export const itemExists = (db: Db, itemId: string): boolean => !!db.select({ id: workoutItems.id }).from(workoutItems).where(eq(workoutItems.id, itemId)).get();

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

/** The workout's items in stored order (the first of a pair is the one with the lower index), for the superset rules. */
function orderedItems(tx: Db, workoutId: string): ItemRow[] {
  return tx.select().from(workoutItems).where(eq(workoutItems.workoutId, workoutId)).orderBy(asc(workoutItems.orderInWorkout)).all();
}

/** One `item.update` with only `{ id, supersetGroup }` (#341); a no-op when the value is the stored one. */
function setSupersetGroup(ctx: Ctx, tx: Db, at: string, item: ItemRow, supersetGroup: string | null): void {
  if (item.supersetGroup === supersetGroup) return;
  tx.update(workoutItems).set({ supersetGroup, updatedAt: at }).where(eq(workoutItems.id, item.id)).run();
  emit(ctx, tx, at, "item.update", "item", item.id, { id: item.id, supersetGroup });
}

/** "Połącz w superserię" with another exercise of the workout (#341): both get a new group. Stored on the items only. */
export function linkItems(ctx: Ctx, itemId: string, otherItemId: string): void {
  act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    const other = requireItem(tx, otherItemId);
    const items = orderedItems(tx, item.workoutId);
    const a = items.findIndex((i) => i.id === itemId);
    const b = items.findIndex((i) => i.id === otherItemId);
    if (a === b || b < 0 || !supersetCandidates(items, a).includes(b)) throw new ValidationError("Tych ćwiczeń nie można połączyć w superserię");
    const group = ctx.newId();
    setSupersetGroup(ctx, tx, at, item, group);
    setSupersetGroup(ctx, tx, at, other, group);
  });
}

/** "Połącz w superserię" with an exercise that is not in the workout yet (a plan one or a new one): it is added in the pair. */
export function addItemPairedWith(ctx: Ctx, itemId: string, exerciseId: string): ItemRow {
  return act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    const items = orderedItems(tx, item.workoutId);
    if (supersetRole(items, items.findIndex((i) => i.id === itemId)) !== null) throw new ValidationError("To ćwiczenie jest już w superserii");
    const group = ctx.newId();
    const added = insertItem(ctx, tx, at, item.workoutId, exerciseId, undefined, group);
    setSupersetGroup(ctx, tx, at, item, group);
    return added;
  });
}

/** "Rozłącz superserię" (#341): both exercises of the item's pair lose the group. */
export function unlinkItemSuperset(ctx: Ctx, itemId: string): void {
  act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    if (!item.supersetGroup) return;
    for (const i of orderedItems(tx, item.workoutId)) if (i.supersetGroup === item.supersetGroup) setSupersetGroup(ctx, tx, at, i, null);
  });
}

/** The plan of a workout as plan items (with groups and alternatives), or null without a plan. */
function workoutPlanItems(tx: Db, workoutId: string) {
  requireWorkout(tx, workoutId);
  return planOfWorkout(tx, workoutId)?.items ?? null;
}

/**
 * Adds an exercise the way every add path does (#341): when the workout's plan pairs it, the partner is added too (unless
 * already there), both with the plan's group. Returns the rows added, the asked exercise first. An exercise already in
 * the workout is skipped when `skipPresent` (for "Dodaj wszystkie", which lists the partner as well).
 */
export function addExerciseWithPair(ctx: Ctx, workoutId: string, exerciseId: string, skipPresent = false): ItemRow[] {
  return act(ctx, (tx, at) => addWithPair(ctx, tx, at, workoutId, exerciseId, skipPresent));
}

/** "Dodaj wszystkie" (#341): in plan order, each pair once. */
export function addExercisesWithPairs(ctx: Ctx, workoutId: string, exerciseIds: string[]): ItemRow[] {
  return act(ctx, (tx, at) => exerciseIds.flatMap((id) => addWithPair(ctx, tx, at, workoutId, id, true)));
}

function addWithPair(ctx: Ctx, tx: Db, at: string, workoutId: string, exerciseId: string, skipPresent: boolean, order?: number): ItemRow[] {
  const present = tx.select({ id: workoutItems.exerciseId }).from(workoutItems).where(eq(workoutItems.workoutId, workoutId)).all().map((r) => r.id);
  if (skipPresent && present.includes(exerciseId)) return [];
  return exercisesToAdd(workoutPlanItems(tx, workoutId), exerciseId, present).map((e, i) =>
    insertItem(ctx, tx, at, workoutId, e.exerciseId, undefined, e.supersetGroup, i === 0 ? order : undefined),
  );
}

export function deleteItem(ctx: Ctx, itemId: string): void {
  act(ctx, (tx, at) => {
    const item = requireItem(tx, itemId);
    deleteItemRows(tx, itemId);
    if (requireWorkout(tx, item.workoutId).status !== "COMPLETED") restorePendingNote(tx, ctx.newId, item.exerciseId, item.previousNote, at);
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
