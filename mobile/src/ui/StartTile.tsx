import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";
import { Icon, type IconName } from "./icons";

interface StartTileProps {
  icon?: IconName;
  /** Drawn instead of the icon. */
  picture?: ReactNode;
  label: string;
  text: string;
  testID: string;
  onPress: () => void;
}

/** One thing and one tap under today's workout on Start (ADR 152, PWA StartTile). Two in a row; an odd last one takes the whole row. */
export function StartTile({ icon = "book", picture, label, text, testID, onPress }: StartTileProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      {picture ?? <Icon name={icon} size={22} strokeWidth={1.8} color={c.a2} />}
      <View>
        <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
        <Text numberOfLines={3} style={[styles.text, tabularNums, { color: c.text }]}>
          {text.replace(/(\d) kg/g, "$1\u00a0kg")}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: "45%", minWidth: 0, minHeight: 104, borderRadius: 16, borderWidth: 1, padding: 14, justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  label: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  text: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
});
