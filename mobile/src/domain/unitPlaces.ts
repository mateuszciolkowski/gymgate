/**
 * Where the exercises are done and which places are in lb (ADR 086, 135), for the list in the settings. Same module as
 * `frontend/src/utils/unitPlaces.ts`; fixture `shared/parity/unitPlaces.json`.
 */
import { gymLabel, NO_GYM } from "./gymResults";
import { unitKey } from "./weightUnit";

export interface UnitPlace {
  /** `unitKey`: what the unit is stored under. */
  key: string;
  label: string;
}
export interface UnitGroup {
  /** The exercise; for a machine without a finished workout, the machine. */
  title: string;
  places: UnitPlace[];
  /** Some place is in lb. */
  pounds: boolean;
}

interface Input {
  /** `parsePoundKeys` of the device. */
  keys: readonly string[];
  workouts: ReadonlyArray<{
    status: string;
    gymId?: string | null;
    items: ReadonlyArray<{ exerciseId: string; gymMachineId?: string | null; sets: readonly unknown[] }>;
  }>;
  /** `homeGymId`: the gym of a workout without one. */
  home: string | null;
  machines: ReadonlyArray<{ id: string; gymId: string; name: string }>;
  gymNames: Record<string, string>;
  exerciseNames: Record<string, string>;
}

/** Every exercise done, with all its gyms and machines: those with a place in lb first, then by name. */
export function unitPlaces({ keys, workouts, home, machines, gymNames, exerciseNames }: Input): UnitGroup[] {
  const machineById = new Map(machines.map((m) => [m.id, m]));
  const pounds = new Set(keys);
  const byExercise = new Map<string, Map<string, string>>();
  const add = (exerciseId: string, key: string, label: string) => {
    if (exerciseNames[exerciseId] === undefined) return;
    byExercise.set(exerciseId, (byExercise.get(exerciseId) ?? new Map<string, string>()).set(key, label));
  };
  const machineLabel = (m: { name: string; gymId: string }) => `${m.name} · ${gymLabel(m.gymId, gymNames)}`;

  for (const w of workouts) {
    if (w.status !== "COMPLETED") continue;
    for (const i of w.items) {
      if (i.sets.length === 0) continue;
      const machine = i.gymMachineId ? machineById.get(i.gymMachineId) : undefined;
      if (i.gymMachineId && !machine) continue; // a deleted machine cannot be used again
      const gym = w.gymId ?? home;
      add(i.exerciseId, unitKey(i.exerciseId, i.gymMachineId, gym), machine ? machineLabel(machine) : gymLabel(gym ?? NO_GYM, gymNames));
    }
  }

  // A choice made in a workout that is not finished yet.
  const groups: UnitGroup[] = [];
  const seen = new Set([...byExercise.values()].flatMap((places) => [...places.keys()]));
  for (const key of pounds) {
    if (seen.has(key)) continue;
    if (key.startsWith("m:")) {
      const machine = machineById.get(key.slice(2));
      if (machine) groups.push({ title: machine.name, places: [{ key, label: gymLabel(machine.gymId, gymNames) }], pounds: true });
    } else {
      const at = key.lastIndexOf("@");
      add(key.slice(0, at), key, gymLabel(key.slice(at + 1), gymNames));
    }
  }

  for (const [exerciseId, places] of byExercise) {
    groups.push({ title: exerciseNames[exerciseId]!, places: [...places].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, "pl")), pounds: [...places.keys()].some((key) => pounds.has(key)) });
  }
  return groups.sort((a, b) => Number(b.pounds) - Number(a.pounds) || a.title.localeCompare(b.title, "pl"));
}
