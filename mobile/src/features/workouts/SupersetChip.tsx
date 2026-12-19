import { StyleSheet, Text, View } from "react-native";
import { fonts, typeScale, useTheme } from "@/theme";

/** The small "A1"/"A2" chip of a superset pair (#341) next to an exercise name; the label comes from `supersetLabels`. */
export function SupersetChip({ label, testID }: { label: string; testID?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`Superseria ${label}`}
      style={[styles.chip, { backgroundColor: c.surface2, borderColor: c.a2 }]}
    >
      <Text style={[styles.text, { color: c.a2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, borderWidth: 1, alignSelf: "flex-start" },
  text: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16.5 },
});
