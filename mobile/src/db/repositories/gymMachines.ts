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

export function createMachine(ctx: Ctx, input: { gymId: string; name: string }): GymMachineRow {
  const name = machineName(input.name);
  return act(ctx, (tx, at) => {
    const row: GymMachineRow = { id: ctx.newId(), gymId: input.gymId, name, createdAt: at, updatedAt: at };
    tx.insert(gymMachines).values(row).run();
    emit(ctx, tx, at, "gymMachine.create", "gymMachine", row.id, { id: row.id, gymId: row.gymId, name });
    return row;
  });
}

export function renameMachine(ctx: Ctx, id: string, rawName: string): void {
  const name = machineName(rawName);
  act(ctx, (tx, at) => {
    if (!tx.select({ id: gymMachines.id }).from(gymMachines).where(eq(gymMachines.id, id)).get()) throw new NotFoundLocalError("Nie znaleziono maszyny");
    tx.update(gymMachines).set({ name, updatedAt: at }).where(eq(gymMachines.id, id)).run();
    emit(ctx, tx, at, "gymMachine.update", "gymMachine", id, { id, name });
  });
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
