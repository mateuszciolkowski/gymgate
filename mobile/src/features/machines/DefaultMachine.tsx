import { useEffect } from "react";
import { createMachine, listMachines } from "@/db/repositories";
import { defaultReady, machineOfChoice, readyMachines, stationOf, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { loadDeviceFlag, saveDeviceFlag } from "@/features/settings/progressionStore";
import { useAction, useDb, useSession, useSync } from "@/providers";
import { useMyMachines } from "./useMyMachines";

const ownKey = (gymId: string, station: string | null) => `ownMachine:${gymId}|${station}`;
/** The user removed the name of the ordinary machine: no ready one takes its place by itself (on this device). */
export const keepUnnamed = (gymId: string, station: string | null) => saveDeviceFlag(ownKey(gymId, station));

const naming = new Map<string, Promise<ReadyMachine[]>>();

/** At an exercise on a machine without a name: takes a ready one by itself, only with a network (ADR 168, PWA `nameByReady`), or tells which ones it may be (ADR 169). Shows nothing. */
export function DefaultMachine({ gymId, exercise, onUnsure }: { gymId: string; exercise: StationExercise; onUnsure: (machines: ReadyMachine[]) => void }) {
  const mine = useMyMachines();
  const { db } = useDb();
  const { api } = useSession().session;
  const { engine } = useSync();
  const act = useAction();
  const loaded = !!mine;
  const trained = machineOfChoice(mine?.machines ?? [], { rowId: null, label: "" }, gymId, exercise).exercises.some((e) => e.last);
  useEffect(() => {
    const station = stationOf(exercise);
    const key = ownKey(gymId, station);
    if (!loaded || loadDeviceFlag(key)) return;
    const name = async (): Promise<ReadyMachine[]> => {
      const list = (await api.get<{ data: ReadyMachine[] }>(`/api/gym-machines/shared?gymId=${gymId}`)).data ?? [];
      const { here } = readyMachines(list, { gymId, exercises: [exercise], machines: [], gymNames: {} });
      if (here.length === 0) return [];
      // Another device may have named it already.
      await engine?.syncNow();
      const machines = listMachines(db);
      // An older photo of this exercise here is the user's own (ADR 105); a ready one would hide it.
      if (trained && (await api.get<{ data: { image: string } | null }>(`/api/gym-photos/${exercise.id}/${gymId}`)).data) return [];
      const ready = defaultReady(here, { gymId, exercise, machines, trained });
      if (ready) act((ctx) => createMachine(ctx, { gymId, name: ready.name, ordinary: true, station: ready.station ?? station, exerciseIds: ready.exerciseIds, brand: ready.brand, sharedId: ready.id, thumb: ready.thumb }));
      return ready || defaultReady(here, { gymId, exercise, machines, trained: false }) === null ? [] : here;
    };
    // Only a help: the exercise works without a name.
    const running = naming.get(key) ?? name().catch(() => []).finally(() => naming.delete(key));
    naming.set(key, running);
    let alive = true;
    void running.then((unsure) => alive && onUnsure(unsure));
    return () => {
      alive = false;
    };
    // The exercise is a new object after every change of the workout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gymId, exercise.id, trained, loaded]);
  return null;
}
