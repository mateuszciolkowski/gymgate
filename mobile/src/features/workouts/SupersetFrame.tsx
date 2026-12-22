import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, typeScale, useTheme } from "@/theme";
import { HIT_SLOP } from "@/ui/touch";

export const SUPERSET_RADIUS = 20;
/** Between the two cards of a pair. */
export const PAIR_GAP = 8;

/** A small filled pill on the frame's top edge ("⇄ SUPERSERIA", "Rozłącz"), in the accent colour (#341). */
export function SupersetPill({ label, onPress, testID, accessibilityLabel }: { label: string; onPress?: () => void; testID?: string; accessibilityLabel?: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const body = <Text style={[styles.pillText, { color: c.onAccent }]}>{label}</Text>;
  const style = [styles.pill, { backgroundColor: c.a1 }];
  return onPress ? (
    <Pressable hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} testID={testID} onPress={onPress} style={style}>
      {body}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>
      {body}
    </View>
  );
}

/** Style of one segment of the frame: `part` "top"/"bottom" for a frame split over two rows, "all" for a whole one. */
export function useFrameStyle(part: "all" | "top" | "bottom") {
  const { theme } = useTheme();
  const c = theme.colors;
  return {
    borderColor: c.a1,
    backgroundColor: c.recordBg,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderTopWidth: part === "bottom" ? 0 : 1.5,
    borderBottomWidth: part === "top" ? 0 : 1.5,
    borderTopLeftRadius: part === "bottom" ? 0 : SUPERSET_RADIUS,
    borderTopRightRadius: part === "bottom" ? 0 : SUPERSET_RADIUS,
    borderBottomLeftRadius: part === "top" ? 0 : SUPERSET_RADIUS,
    borderBottomRightRadius: part === "top" ? 0 : SUPERSET_RADIUS,
  } as const;
}

/** The shared frame of a superset pair around its two cards (#341): accent border, light tint, pill on the top edge. */
export function SupersetFrame({ pill, testID, children }: { pill: string; testID?: string; children: ReactNode }) {
  const frame = useFrameStyle("all");
  return (
    <View testID={testID} style={[styles.frame, frame]}>
      <View style={styles.pillRow}>
        <SupersetPill label={pill} testID={testID ? `${testID}-pill` : undefined} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { padding: 8, paddingTop: 16, gap: PAIR_GAP, marginTop: 8 },
  pillRow: { position: "absolute", top: -9, left: 14, flexDirection: "row", zIndex: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16.5, letterSpacing: 0.4 },
});
