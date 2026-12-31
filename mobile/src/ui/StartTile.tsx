import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";
import { Icon, type IconName } from "./icons";

interface StartTileProps {
  icon?: IconName;
  /** An SVG path drawn instead of the icon. */
  picture?: string;
  label: string;
  text: string;
  /** Under the text, e.g. the bars of the week. */
  children?: ReactNode;
  testID: string;
  onPress: () => void;
}

/** One thing and one tap on Start (ADR 152, PWA StartTile). Two in a row; an odd last one takes the whole row. */
export function StartTile({ icon, picture, label, text, children, testID, onPress }: StartTileProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      {picture ? (
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c.a2} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <Path d={picture} />
        </Svg>
      ) : icon ? <Icon name={icon} size={22} strokeWidth={1.8} color={c.a2} /> : null}
      <View>
        <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
        <Text numberOfLines={3} style={[styles.text, tabularNums, { color: c.text }]}>
          {text.replace(/(\d) kg/g, "$1\u00a0kg")}
        </Text>
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: "45%", minWidth: 0, minHeight: 104, borderRadius: 16, borderWidth: 1, padding: 14, justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  label: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  text: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
});
