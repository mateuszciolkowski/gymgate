import { StyleSheet, Text, View } from "react-native";
import { fonts, typeScale, useTheme } from "@/theme";

/** The coach's own words at the exercise, for this workout (ADR 177, PWA CoachNote). */
export function CoachNote({ note }: { note: string }) {
  const c = useTheme().theme.colors;
  return (
    <View testID="coach-note" style={[styles.box, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <Text style={[styles.label, { color: c.a2 }]}>Uwaga od trenera</Text>
      <Text style={[styles.text, { color: c.text }]}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 12, borderRadius: 12, borderWidth: 1, padding: 12 },
  label: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16.5, marginBottom: 2 },
  text: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 22 },
});
