import { Pressable, StyleSheet, Text } from "react-native";
import { fonts, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "./touch";

interface Props {
  label: string;
  isActive: boolean;
  onPress: () => void;
  testID?: string;
  /** One of a few choices beside a main button: a neutral fill and frame, so the accent stays with the button (ADR 081). */
  quiet?: boolean;
}

export function FilterChip({ label, isActive, onPress, testID, quiet = false }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable hitSlop={HIT_SLOP_Y}
      accessibilityRole="button"
      testID={testID}
      accessibilityState={{ selected: isActive }}
      onPress={onPress}
      style={[styles.chip, quiet ? [styles.quiet, { backgroundColor: isActive ? c.surface3 : "transparent", borderColor: isActive ? c.textMuted : c.borderMed }] : { backgroundColor: isActive ? c.btnBg : c.surface2 }]}
    >
      <Text style={[styles.label, quiet && styles.quietLabel, { color: isActive ? (quiet ? c.text : c.onAccent) : c.textSub }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  quiet: { minHeight: 44, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1.5, flexGrow: 1, alignItems: "center", justifyContent: "center" },
  quietLabel: { fontFamily: fonts.dmSans[600] },
  label: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
});
