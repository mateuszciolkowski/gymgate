import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { workoutsWord } from "@/domain/formatters";
import { gymLabel, gymSetText } from "@/domain/gymResults";
import type { RatioStatus } from "@/domain/machineRatio";
import type { exerciseMachines } from "@/domain/machineSetups";
import { machineByKey, type MyMachine } from "@/domain/myMachines";
import { weightText } from "@/domain/weightUnit";
import { MachineModal } from "@/features/machines/MachineModal";
import { MachineRow } from "@/features/machines/MachineRow";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { pwaBarlow, useTheme } from "@/theme";

type Compared = NonNullable<ReturnType<typeof exerciseMachines>>;

const STATUS: Record<RatioStatus, string> = {
  reference: "Tu ćwiczysz najczęściej",
  sure: "",
  rough: "Porównanie na razie przybliżone",
  unknown: "Za mało treningów, żeby porównać ciężary",
  usual: "Wyniki liczone razem z najczęstszą",
};

/** Exercise tab "Maszyny" (#304, ADR 165): the machines of the exercise by gym, with photos and what a weight means on each (PWA MachinesTab). */
export function MachinesTab({ exerciseId, machines, compared, gymNames }: { exerciseId: string; machines: MyMachine[]; compared: Compared | null; gymNames: Record<string, string> }) {
  const unit = useStatsUnit();
  const { theme, display } = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const gyms = useMemo(() => [...new Set(machines.map((m) => m.gym))], [machines]);
  return (
    <View style={styles.list}>
      {gyms.map((gym) => (
        <View key={gym} testID={`exercise-machines-${gym}`}>
          <Text accessibilityRole="header" style={[styles.heading, display(700, true), { color: theme.colors.text }]}>{gymLabel(gym, gymNames)}</Text>
          {machines.filter((m) => m.gym === gym).map((m, i) => {
            const last = m.exercises.find((e) => e.id === exerciseId)?.last;
            const card = compared?.cards.find((x) => x.key === (m.ordinary ? `g:${m.gym}` : m.key));
            const note = card && (card.equivalence ? `${weightText(card.equivalence.reference, unit)} ${compared!.referencePlace} to tutaj ok. ${weightText(card.equivalence.here, unit)}` : STATUS[card.status]);
            const line = [last ? `Ostatnio ${gymSetText(last, unit)}` : "Jeszcze bez wyniku", card && `${card.sessions} ${workoutsWord(card.sessions)}`].filter(Boolean).join(" · ");
            return <MachineRow key={m.key} first={i === 0} machine={m} line={line} note={note || undefined} onPress={() => setOpen(m.key)} />;
          })}
        </View>
      ))}
      <MachineModal machine={machineByKey(machines, open)} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginBottom: 24 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23, marginTop: 16, marginBottom: 4 },
});
