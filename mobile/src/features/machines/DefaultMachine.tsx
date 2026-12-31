import { useEffect } from "react";
import { createMachine, listMachines } from "@/db/repositories";
import { defaultReady, machineOfChoice, readyMachines, stationOf, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { loadDeviceFlag, saveDeviceFlag } from "@/features/settings/progressionStore";
import { useAction, useDb, useSession, useSync } from "@/providers";
import { useMyMachines } from "./useMyMachines";

const ownKey = (gymId: string, station: string | null) => `ownMachine:${gymId}|${station}`;
/** The user removed the name of the ordinary machine: no ready one takes its place by itself (on this device). */
export const keepUnnamed = (gymId: string, station: string | null) => saveDeviceFlag(ownKey(gymId, station));

const naming = new Set<string>();

/** At an exercise on a machine without a name: takes a ready one by itself, only with a network (ADR 168, PWA `nameByReady`). Shows nothing. */
export function DefaultMachine({ gymId, exercise }: { gymId: string; exercise: StationExercise }) {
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
    if (!loaded || naming.has(key) || loadDeviceFlag(key)) return;
    const name = async () => {
      const list = (await api.get<{ data: ReadyMachine[] }>(`/api/gym-machines/shared?gymId=${gymId}`)).data ?? [];
      const { here } = readyMachines(list, { gymId, exercises: [exercise], machines: [], gymNames: {} });
      if (here.length === 0) return;
      // Another device may have named it already.
      await engine?.syncNow();
      const ready = defaultReady(here, { gymId, exercise, machines: listMachines(db), trained });
      if (!ready) return;
      // An older photo of this exercise here is the user's own (ADR 105); a ready one would hide it.
      if (trained && (await api.get<{ data: { image: string } | null }>(`/api/gym-photos/${exercise.id}/${gymId}`)).data) return;
      act((ctx) => createMachine(ctx, { gymId, name: ready.name, ordinary: true, station: ready.station ?? station, exerciseIds: ready.exerciseIds, sharedId: ready.id, thumb: ready.thumb }));
    };
    naming.add(key);
    // Only a help: the exercise works without a name.
    void name().catch(() => {}).finally(() => naming.delete(key));
    // The exercise is a new object after every change of the workout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gymId, exercise.id, trained, loaded]);
  return null;
}
