import { StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import type { ProgressTip } from "@/domain/progressTip";
import { fonts, MAX_FONT_SCALE, tabularNums, useTheme } from "@/theme";

/** The assistant's box above the sets (ADR 097, PWA ProgressTipBox): what to add today and why, then one short line after a set done as suggested. */
export function ProgressTipBox({ tip }: { tip: ProgressTip }) {
  const c = useTheme().theme.colors;
  return (
    <View testID="progress-tip" accessible accessibilityLiveRegion="polite" style={[styles.box, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, tabularNums, { color: c.a2 }]}>{tip.title}</Text>
      {tip.text ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.text, tabularNums, { color: c.textSub }]}>{tip.text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  text: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
