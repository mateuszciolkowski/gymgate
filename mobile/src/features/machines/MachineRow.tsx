import { Pressable, StyleSheet, View } from "react-native";
import type { MyMachine } from "@/domain/myMachines";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { MachineThumb } from "./MachineThumb";

/** One machine in a list: photo, name, lines under it, and what is still missing (PWA MachineRow). */
export function MachineRow({ machine, title = machine.name, line, note, first, onPress }: { machine: MyMachine; title?: string; line: string; note?: string; first: boolean; onPress: () => void }) {
  const c = useTheme().theme.colors;
  return (
    <Pressable accessibilityRole="button" testID={`machine-${machine.key}`} onPress={onPress} style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: c.border }]}>
      <MachineThumb thumb={machine.thumb} />
      <View style={styles.text}>
        <Text style={[styles.name, { color: c.text }]}>{title}</Text>
        <Text style={[styles.line, { color: c.textSub }, tabularNums]}>{line}</Text>
        {note ? <Text style={[styles.line, { color: c.textSub }, tabularNums]}>{note}</Text> : null}
        {machine.named ? null : <Text style={[styles.line, styles.missing, { color: c.a2 }]}>Nazwij i dodaj zdjęcie</Text>}
      </View>
      <Icon name="chevronRight" size={14} strokeWidth={2} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingVertical: 10 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  missing: { fontFamily: fonts.dmSans[600] },
});
