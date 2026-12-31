import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { listGyms, listMachines } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymLabel } from "@/domain/gymResults";
import { gymNamesById } from "@/domain/gymSearch";
import { readyMachines, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { useDbQuery, useSession } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { ScaledText as Text } from "@/ui/ScaledText";
import { MachineThumb } from "./MachineThumb";

const read = (db: Db) => ({ rows: listMachines(db), names: gymNamesById(listGyms(db)) });

/** The ready machines for these exercises at the gym (ADR 167); empty without a network. `except`: the machine being changed. */
export function useReadyMachines(gymId: string, exercises: readonly StationExercise[], except?: string | null) {
  const { api } = useSession().session;
  const local = useDbQuery(read);
  const [ready, setReady] = useState<ReadyMachine[]>([]);
  useEffect(() => {
    let alive = true;
    // Only a help: without it the user adds their own.
    api.get<{ data: ReadyMachine[] }>(`/api/gym-machines/shared?gymId=${gymId}`).then((r) => alive && setReady(r.data ?? []), () => {});
    return () => {
      alive = false;
    };
  }, [api, gymId]);
  const names = local?.names ?? {};
  // Of this gym first: the same maker often delivers the whole room.
  const brands = [...(local?.rows ?? []).filter((m) => m.gymId === gymId), ...ready.filter((r) => r.gymId === gymId), ...ready].flatMap((m) => m.brand ?? []);
  return { brands, ...readyMachines(ready, { gymId, exercises, machines: (local?.rows ?? []).filter((m) => m.id !== except), gymNames: names }), names };
}

/** One group of ready machines, each taken with one tap; `gymId`: the gym that needs no name next to its machines. */
export function ReadyList({ title, machines, names, gymId, disabled, onPick }: { title?: string; machines: ReadyMachine[]; names: Record<string, string>; gymId: string; disabled?: boolean; onPick: (machine: ReadyMachine) => void }) {
  const c = useTheme().theme.colors;
  if (machines.length === 0) return null;
  return (
    <View style={styles.list}>
      {title ? <Text accessibilityRole="header" style={[styles.title, { color: c.textSub }]}>{title}</Text> : null}
      {machines.map((m) => (
        <Pressable key={m.id} accessibilityRole="button" disabled={disabled} testID={`ready-${m.id}`} onPress={() => onPick(m)} style={[styles.row, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <MachineThumb thumb={m.thumb} size={48} />
          <View style={styles.text}>
            <Text style={[styles.name, { color: c.text }]}>{m.name}</Text>
            {m.brand || m.gymId !== gymId ? <Text style={[styles.gym, { color: c.textSub }]}>{[m.brand, m.gymId !== gymId && gymLabel(m.gymId, names)].filter(Boolean).join(" · ")}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Ready machines to take with one tap: those of this gym, then those of the chain, which only may be here (PWA ReadyMachines). */
export function ReadyMachines({ here, chain, names, gymId, disabled, onPick }: ReturnType<typeof useReadyMachines> & { gymId: string; disabled?: boolean; onPick: (machine: ReadyMachine) => void }) {
  const list = { names, gymId, disabled, onPick };
  return (
    <>
      <ReadyList machines={here} {...list} />
      <ReadyList title="Mogą być też tutaj" machines={chain} {...list} />
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginTop: 8 },
  title: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderRadius: 12 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  gym: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
});
