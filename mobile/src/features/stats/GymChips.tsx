import { StyleSheet, View } from "react-native";
import { gymLabel } from "@/domain/gymResults";
import { Pill } from "@/features/exercises/ExerciseCard";

/**
 * "Wszystkie" plus one chip per gym (#304, #335); `selected` null = all. Same chips in the exercise screen and in
 * "Ciężary na siłowniach" (PWA GymChips); `all` false hides "Wszystkie" where a gym must be picked.
 */
export function GymChips({
  gyms,
  names,
  selected,
  onSelect,
  all = true,
  testID = "gym-filter",
}: {
  gyms: string[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (gym: string | null) => void;
  all?: boolean;
  testID?: string;
}) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Siłownia" style={styles.row}>
      {all ? <Pill testID={`${testID}-all`} label="Wszystkie" active={selected === null} onPress={() => onSelect(null)} /> : null}
      {gyms.map((g) => (
        <Pill key={g} testID={`${testID}-${g}`} label={gymLabel(g, names)} active={selected === g} onPress={() => onSelect(g)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", flexWrap: "wrap", gap: 8 } });
