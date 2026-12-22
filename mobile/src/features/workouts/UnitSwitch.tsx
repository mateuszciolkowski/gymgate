import { StyleSheet, View } from "react-native";
import type { WeightUnit } from "@/domain/weightUnit";
import { Segments } from "@/ui/Segments";

const UNITS = [
  { id: "kg", label: "kg" },
  { id: "lb", label: "lb" },
] as const;

/** "kg | lb" of the machine in use (ADR 085) or of the statistics (ADR 086, PWA UnitSwitch). */
export function UnitSwitch({ unit, onChange, testID, label = "Jednostka ciężaru" }: { unit: WeightUnit; onChange: (unit: WeightUnit) => void; testID: string; label?: string }) {
  return (
    <View accessibilityLabel={label} style={styles.root}>
      <Segments quiet options={UNITS} value={unit} onChange={onChange} testID={testID} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { width: 104 } });
