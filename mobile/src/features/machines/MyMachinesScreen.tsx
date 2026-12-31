import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { exercisesWord } from "@/domain/formatters";
import { gymLabel, gymSetText } from "@/domain/gymResults";
import { machineByKey, type MyMachine } from "@/domain/myMachines";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { EmptyState, ScreenContainer, ScreenHeader, Segments } from "@/ui";
import { MachineModal } from "./MachineModal";
import { MachineRow } from "./MachineRow";
import { useMyMachines } from "./useMyMachines";

const VIEWS = [
  { id: "gyms", label: "Siłownie" },
  { id: "exercises", label: "Ćwiczenia" },
] as const;

/** "Moje maszyny" (#694, ADR 165): every machine with its photo and name, by gym or by exercise. Same as the PWA's MyMachinesScreen. */
export function MyMachinesScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const unit = useStatsUnit();
  const mine = useMyMachines();
  const machines = useMemo(() => mine?.machines ?? [], [mine]);
  const names = mine?.gymNames ?? {};
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("gyms");
  const [open, setOpen] = useState<string | null>(null);
  const byGym = useMemo(() => [...new Set(machines.map((m) => m.gym))], [machines]);
  const byExercise = useMemo(
    () => [...new Map(machines.flatMap((m) => m.exercises).map((e) => [e.id, e.name]))].sort((a, b) => a[1].localeCompare(b[1], "pl")),
    [machines],
  );
  const heading = (text: string) => <Text accessibilityRole="header" style={[styles.heading, display(700, true), { color: c.text }]}>{text}</Text>;
  const underGym = (m: MyMachine) => {
    const [first] = m.exercises;
    const count = m.exercises.length;
    if (count > 1) return `${count} ${exercisesWord(count)}: ${m.exercises.map((e) => e.name).join(", ")}`;
    return first?.last ? `${m.many ? first.name : "Ostatnio"} ${gymSetText(first.last, unit)}` : "Jeszcze bez wyniku";
  };
  const group = (title: string, list: MyMachine[]) =>
    list.length > 0 ? (
      <View>
        <Text style={[styles.group, { color: c.textSub }]}>{title}</Text>
        {list.map((m, i) => <MachineRow key={m.key} first={i === 0} machine={m} line={underGym(m)} onPress={() => setOpen(m.key)} />)}
      </View>
    ) : null;

  return (
    <ScreenContainer>
      <ScreenHeader title="Moje maszyny" onBack={() => router.back()} />
      {machines.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
          <EmptyState title="Tu zobaczysz swoje maszyny" description="Pojawią się same po treningu na maszynie albo wyciągu, na wybranej siłowni." />
        </View>
      ) : (
        <>
          <Segments testID="machines-view" options={VIEWS} value={view} onChange={setView} />
          {view === "gyms"
            ? byGym.map((gym) => {
                const here = machines.filter((m) => m.gym === gym);
                return (
                  <View key={gym} testID={`machines-gym-${gym}`}>
                    {heading(gymLabel(gym, names))}
                    {group("Do wielu ćwiczeń", here.filter((m) => m.many))}
                    {group("Do jednego ćwiczenia", here.filter((m) => !m.many))}
                  </View>
                );
              })
            : byExercise.map(([id, name]) => (
                <View key={id} testID={`machines-exercise-${id}`}>
                  {heading(name)}
                  {machines.filter((m) => m.exercises.some((e) => e.id === id)).map((m, i) => {
                    const last = m.exercises.find((e) => e.id === id)?.last;
                    const gym = gymLabel(m.gym, names);
                    const result = last ? gymSetText(last, unit) : "Jeszcze bez wyniku";
                    // A machine called like the exercise would repeat the heading.
                    const same = m.name === name;
                    return <MachineRow key={m.key} first={i === 0} machine={m} title={same ? gym : m.name} line={same ? result : `${gym} · ${result}`} onPress={() => setOpen(m.key)} />;
                  })}
                </View>
              ))}
        </>
      )}
      <MachineModal machine={machineByKey(machines, open)} onClose={() => setOpen(null)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  empty: { borderRadius: 16, borderWidth: 1, borderStyle: "dashed", padding: 12 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23, marginTop: 24, marginBottom: 4 },
  group: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19, marginTop: 12 },
});
