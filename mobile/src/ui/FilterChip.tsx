import { Pressable, StyleSheet, Text } from "react-native";
import { fonts, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "./touch";

export function FilterChip({ label, isActive, onPress, testID }: { label: string; isActive: boolean; onPress: () => void; testID?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable hitSlop={HIT_SLOP_Y}
      accessibilityRole="button"
      testID={testID}
      accessibilityState={{ selected: isActive }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: isActive ? c.btnBg : c.surface2 }]}
    >
      <Text style={[styles.label, { color: isActive ? c.onAccent : c.textSub }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  label: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
});
