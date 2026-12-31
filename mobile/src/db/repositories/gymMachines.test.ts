import { eq } from "drizzle-orm";
import { exercises, gymMachines, workoutItems } from "../schema";
import { outboxOps, seedExercise, setupWorld } from "../testing";
import { operationSchema } from "../../sync/wireFixture";
import { applyPull, currentToPull, deleteLocal } from "../../sync/apply";
import { describeIssue, groupIssues } from "../../sync/issues";
import { emptyPull } from "../../sync/testApi";
import { addItem, createGym, createMachine, createWorkout, deleteMachine, listMachines, machineGymMap, updateMachine, requireItem, setItemMachine } from ".";
import { deleteGymRows } from "./gyms";

const stamp = "2026-01-01T09:00:00.000Z";
const machine = (id: string, gymId = "g1", over: object = {}) => ({ id, gymId, name: `M ${id}`, createdAt: stamp, updatedAt: stamp, ...over });
const pull = (over: object, deletes: Array<{ entity: "gymMachine"; id: string }> = []) => emptyPull({ upserts: { ...emptyPull().upserts, ...over }, deletes });
const valid = (ops: Array<Record<string, unknown>>) => {
  for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
};

describe("gym machines (#304)", () => {
  it("creates, renames and deletes a machine, each with its op; the name is trimmed, 1-40 chars", () => {
    const { db, ctx } = setupWorld();
    const gym = createGym(ctx, { name: "Dom" });
    const m = createMachine(ctx, { gymId: gym.id, name: " Brama wąska " });
    expect(m).toMatchObject({ gymId: gym.id, name: "Brama wąska" });
    updateMachine(ctx, m.id, { name: "Brama szeroka" });
    expect(listMachines(db)).toEqual([expect.objectContaining({ id: m.id, name: "Brama szeroka" })]);
    expect(machineGymMap(db)).toEqual({ [m.id]: gym.id });
    deleteMachine(ctx, m.id);
    expect(listMachines(db)).toEqual([]);
    const ops = outboxOps(db).slice(1);
    expect(ops).toEqual([
      expect.objectContaining({ type: "gymMachine.create", id: m.id, gymId: gym.id, name: "Brama wąska" }),
      expect.objectContaining({ type: "gymMachine.update", id: m.id, name: "Brama szeroka" }),
      expect.objectContaining({ type: "gymMachine.delete", id: m.id }),
    ]);
    valid(ops);
    expect(() => createMachine(ctx, { gymId: gym.id, name: "  " })).toThrow("Nazwa jest wymagana");
    expect(() => createMachine(ctx, { gymId: gym.id, name: "x".repeat(41) })).toThrow("40");
    expect(() => updateMachine(ctx, m.id, { name: "x" })).toThrow("Nie znaleziono maszyny");
  });

  it("an item carries its machine and 'same as usual' in item.add and item.update; deleting the machine unlinks it", () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "00000000-0000-4000-8000-0000000000e1", "Wiosłowanie");
    const gym = createGym(ctx, { name: "Dom" });
    const m = createMachine(ctx, { gymId: gym.id, name: "Brama" });
    const w = createWorkout(ctx, { gymId: gym.id, gymName: "Dom" });
    const plain = addItem(ctx, w.id, "00000000-0000-4000-8000-0000000000e1");
    expect(plain).toMatchObject({ gymMachineId: null, usualRatio: false });
    const item = addItem(ctx, w.id, "00000000-0000-4000-8000-0000000000e1", { gymMachineId: m.id, usualRatio: false });
    expect(requireItem(db, item.id)).toMatchObject({ gymMachineId: m.id, usualRatio: false });
    // A caller passing a wider object (a machine view) writes only the two machine fields.
    setItemMachine(ctx, plain.id, { gymMachineId: null, usualRatio: true, notes: "z widoku" } as never);
    expect(requireItem(db, plain.id)).toMatchObject({ gymMachineId: null, usualRatio: true, notes: null });

    const ops = outboxOps(db);
    const adds = ops.filter((o) => o.type === "item.add");
    expect(adds[0]).not.toHaveProperty("gymMachineId");
    expect(adds[1]).toMatchObject({ gymMachineId: m.id, usualRatio: false });
    expect(ops.at(-1)).toEqual(expect.objectContaining({ type: "item.update", id: plain.id, gymMachineId: null, usualRatio: true }));
    expect(ops.at(-1)).not.toHaveProperty("notes");
    valid(ops);

    deleteMachine(ctx, m.id);
    expect(requireItem(db, item.id).gymMachineId).toBeNull();
  });

  it("pull: stores machines and item fields, a snapshot drops vanished ones but not unsent ones, a delete unlinks items", () => {
    const { db, ctx } = setupWorld();
    const own = createMachine(ctx, { gymId: "g1", name: "Nowa" });
    applyPull(db, pull({ gymMachines: [machine("a"), machine("b")] }), { prune: "first" });
    applyPull(db, pull({ gymMachines: [machine("a")] }), { prune: "first" });
    expect(listMachines(db).map((m) => m.id).sort()).toEqual([own.id, "a"].sort());

    const item = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, notes: null, previousNote: null, gymMachineId: "a", usualRatio: true, createdAt: stamp, updatedAt: stamp };
    applyPull(db, pull({ workoutItems: [item] }));
    expect(requireItem(db, "i1")).toMatchObject({ gymMachineId: "a", usualRatio: true });
    applyPull(db, pull({}, [{ entity: "gymMachine", id: "a" }]));
    expect(requireItem(db, "i1").gymMachineId).toBeNull();
    expect(listMachines(db).map((m) => m.id)).toEqual([own.id]);
  });

  it("pull from an older server keeps machines and item fields", () => {
    const { db } = setupWorld();
    applyPull(db, pull({ gymMachines: [machine("a")] }), { prune: "first" });
    applyPull(db, pull({}), { prune: "first" });
    expect(listMachines(db)).toHaveLength(1);
    const { gymMachineId: _m, usualRatio: _u, ...old } = { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, notes: null, previousNote: null, gymMachineId: "a", usualRatio: true, createdAt: stamp, updatedAt: stamp };
    applyPull(db, pull({ workoutItems: [{ ...old, gymMachineId: "a", usualRatio: true }] }));
    applyPull(db, pull({ workoutItems: [old] }));
    expect(requireItem(db, "i1")).toMatchObject({ gymMachineId: "a", usualRatio: true });
  });

  it("deleting a gym removes its machines and unlinks their items, like the server cascade", () => {
    const { db } = setupWorld();
    applyPull(db, pull({ gymMachines: [machine("a", "g1"), machine("b", "g2")], workoutItems: [{ id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, notes: null, previousNote: null, gymMachineId: "a", usualRatio: false, createdAt: stamp, updatedAt: stamp }] }));
    deleteGymRows(db, "g1");
    expect(listMachines(db).map((m) => m.id)).toEqual(["b"]);
    expect(db.select().from(workoutItems).where(eq(workoutItems.id, "i1")).get()?.gymMachineId).toBeNull();
  });

  it("rejections: restore from current, delete locally, and name the machine in the banner", () => {
    const { db } = setupWorld();
    applyPull(db, { ...emptyPull(), upserts: currentToPull("gymMachine", { ...machine("a"), userId: "u1", name: "Z serwera" }) });
    expect(db.select().from(gymMachines).get()).toMatchObject({ id: "a", name: "Z serwera" });
    deleteLocal(db, "gymMachine", "a");
    expect(listMachines(db)).toEqual([]);
    expect(describeIssue({ type: "gymMachine.update", entity: "gymMachine" })).toBe("Aktualizacja maszyny");
    const issue = { id: 1, opId: "o", type: "gymMachine.update", entity: "gymMachine", entityId: "a", payload: "{}", code: "not_found", error: "x", current: null, status: "open" as const, createdAt: stamp };
    expect(groupIssues([issue])[0]).toMatchObject({ subject: "gymMachine", message: "Maszyna została usunięta na innym urządzeniu; 1 niewysłana zmiana pominięto" });
  });

  it("a new item of a machine exercise starts on the machine last used at this gym; other exercises and gyms do not", () => {
    const { db, ctx } = setupWorld();
    const cable = "00000000-0000-4000-8000-0000000000e1";
    const bench = "00000000-0000-4000-8000-0000000000e2";
    seedExercise(db, cable, "Wyciąg");
    seedExercise(db, bench, "Wyciskanie");
    db.update(exercises).set({ equipment: "CABLE" }).where(eq(exercises.id, cable)).run();
    const home = createGym(ctx, { name: "Dom" });
    const other = createGym(ctx, { name: "Inna" });
    const m = createMachine(ctx, { gymId: home.id, name: "Brama" });
    const before = createWorkout(ctx, { gymId: home.id, workoutDate: "2026-01-01T10:00:00.000Z" });
    addItem(ctx, before.id, cable, { gymMachineId: m.id, usualRatio: true });
    addItem(ctx, before.id, bench, { gymMachineId: m.id, usualRatio: false });

    const now = createWorkout(ctx, { gymId: home.id, workoutDate: "2026-01-08T10:00:00.000Z" });
    expect(addItem(ctx, now.id, cable)).toMatchObject({ gymMachineId: m.id, usualRatio: true });
    expect(addItem(ctx, now.id, bench)).toMatchObject({ gymMachineId: null, usualRatio: false });
    const elsewhere = createWorkout(ctx, { gymId: other.id, workoutDate: "2026-01-09T10:00:00.000Z" });
    expect(addItem(ctx, elsewhere.id, cable)).toMatchObject({ gymMachineId: null, usualRatio: false });
    expect(outboxOps(db).filter((o) => o.type === "item.add").at(-1)).not.toHaveProperty("gymMachineId");
  });
});
