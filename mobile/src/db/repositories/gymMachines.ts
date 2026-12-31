import { eq } from "drizzle-orm";
import { ValidationError } from "../../domain/validation";
import { gymMachines, workoutItems } from "../schema";
import { act, type Ctx, type Db } from "../types";
import { emit, NotFoundLocalError } from "./common";

export type GymMachineRow = typeof gymMachines.$inferSelect;

export function listMachines(db: Db): GymMachineRow[] {
  return db.select().from(gymMachines).all();
}

/** Machine id -> its gym id (input of domain/machineRatio.ts). */
export function machineGymMap(db: Db): Record<string, string> {
  return Object.fromEntries(listMachines(db).map((m) => [m.id, m.gymId]));
}

/** Trimmed, 1-40 chars (backend gymMachine.schema.ts). */
function machineName(raw: string): string {
  const name = raw.trim();
  if (!name) throw new ValidationError("Nazwa jest wymagana");
  if (name.length > 40) throw new ValidationError("Nazwa może mieć najwyżej 40 znaków");
  return name;
}

export function createMachine(ctx: Ctx, input: { gymId: string; name: string; ordinary?: boolean; station?: string | null; exerciseIds?: string[]; brand?: string | null; sharedId?: string; thumb?: string | null }): GymMachineRow {
  const name = machineName(input.name);
  // The photo of a ready machine is only for this device: the server copies its own.
  const { gymId, name: _, thumb = null, ...use } = input;
  return act(ctx, (tx, at) => {
    const row: GymMachineRow = { id: ctx.newId(), gymId, name, ordinary: false, station: null, exerciseIds: [], brand: null, sharedId: null, ...use, thumb, createdAt: at, updatedAt: at };
    tx.insert(gymMachines).values(row).run();
    emit(ctx, tx, at, "gymMachine.create", "gymMachine", row.id, { id: row.id, gymId: row.gymId, name, ...use });
    return row;
  });
}

/** A new name, other exercises it is used for, or a ready machine picked for it (`thumb`: its photo, only for this device). */
export function updateMachine(ctx: Ctx, id: string, change: { name?: string; exerciseIds?: string[]; brand?: string | null; sharedId?: string; thumb?: string | null }): void {
  act(ctx, (tx, at) => {
    const row = tx.select().from(gymMachines).where(eq(gymMachines.id, id)).get();
    if (!row) throw new NotFoundLocalError("Nie znaleziono maszyny");
    // The name goes with every change: the operation requires it.
    const data = { name: machineName(change.name ?? row.name), ...(change.exerciseIds && { exerciseIds: change.exerciseIds }), ...(change.brand !== undefined && { brand: change.brand || null }), ...(change.sharedId && { sharedId: change.sharedId }) };
    tx.update(gymMachines).set({ ...data, thumb: (row.sharedId ? (change.thumb ?? row.thumb) : (row.thumb ?? change.thumb)) ?? null, updatedAt: at }).where(eq(gymMachines.id, id)).run();
    emit(ctx, tx, at, "gymMachine.update", "gymMachine", id, { id, ...data });
  });
}

/** After the server took or removed the photo (online only): its small copy for the lists. */
export function setMachineThumb(db: Db, id: string, thumb: string | null): void {
  db.update(gymMachines).set({ thumb }).where(eq(gymMachines.id, id)).run();
}

export function deleteMachine(ctx: Ctx, id: string): void {
  act(ctx, (tx, at) => {
    deleteMachineRows(tx, id);
    emit(ctx, tx, at, "gymMachine.delete", "gymMachine", id, { id });
  });
}

/** Removes a machine like the server does: its items stay and lose the link. */
export function deleteMachineRows(tx: Db, id: string): void {
  tx.update(workoutItems).set({ gymMachineId: null }).where(eq(workoutItems.gymMachineId, id)).run();
  tx.delete(gymMachines).where(eq(gymMachines.id, id)).run();
}
