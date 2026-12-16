import { StyleSheet, Text } from "react-native";
import { equipmentLabel } from "@/domain/muscles";
import { fonts, useTheme } from "@/theme";

/** Small muted pill with the exercise's equipment (#304); nothing when it is not set. */
export function EquipmentBadge({ equipment, testID }: { equipment: string | null | undefined; testID?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (!equipment) return null;
  return (
    <Text testID={testID} style={[styles.badge, { color: c.textMuted, backgroundColor: c.surface2, borderColor: c.border }]}>
      {equipmentLabel(equipment)}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
  },
});
