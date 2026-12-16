import { StyleSheet, Text, View } from "react-native";
import { equipmentLabel } from "@/domain/muscles";
import { fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";

/** Outlined badge with the exercise's equipment, on its own line under the name (#304); nothing when it is not set. */
export function EquipmentBadge({ equipment, testID }: { equipment: string | null | undefined; testID?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (!equipment) return null;
  return (
    <View testID={testID} style={[styles.badge, { borderColor: c.border }]}>
      <Icon name="dumbbell" size={12} color={c.textMuted} />
      <Text style={[styles.text, { color: c.textMuted }]}>{equipmentLabel(equipment)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "transparent",
  },
  text: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 16 },
});
