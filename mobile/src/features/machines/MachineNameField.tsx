import { StyleSheet, View } from "react-native";
import { nameIdeas } from "@/domain/myMachines";
import { Pill } from "@/features/exercises/ExerciseCard";
import { fonts, useTheme } from "@/theme";
import { TextField } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

/** The name of a machine with a few ready ones to tap (PWA MachineNameField). */
export function MachineNameField({ label, value, station, taken, onChange, testID, autoFocus, ideas = true }: { ideas?: boolean; label: string; value: string; station: string | null; /** Names already given at the gym. */ taken: readonly (string | null)[]; onChange: (value: string) => void; testID: string; autoFocus?: boolean }) {
  const c = useTheme().theme.colors;
  return (
    <View style={styles.box}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextField accessibilityLabel={label} autoFocus={autoFocus} value={value} onChangeText={onChange} placeholder={`np. ${nameIdeas(station, taken)[0] ?? "Po prawej"}`} maxLength={40} testID={testID} style={styles.field} />
      <View style={styles.ideas}>
        {(ideas ? nameIdeas(station, taken) : []).map((idea) => (
          <Pill key={idea} testID={`${testID}-${idea}`} label={idea} active={value === idea} onPress={() => onChange(idea)} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  field: { minHeight: 44 },
  ideas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
