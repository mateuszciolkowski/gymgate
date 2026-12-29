import { StyleSheet, View } from "react-native";
import { fonts, MAX_FONT_SCALE, typeScale, useTheme } from "@/theme";
import { Enter, Shine } from "@/ui/motion";
import { ScaledText as Text } from "@/ui/ScaledText";

/** "Rekord" at an exercise of the summary or at the set that beat every earlier workout (#613); lands with a gleam when it is new. */
export function RecordBadge({ testID, play, delay = 0 }: { testID: string; play: boolean; delay?: number }) {
  const c = useTheme().theme.colors;
  return (
    <Enter from={{ scale: 0.3 }} ms={380} fade={90} delay={delay} spring play={play}>
      <View style={[styles.badge, { backgroundColor: c.medalBg }]}>
        <Text testID={testID} maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.text, { color: c.medal }]}>
          Rekord
        </Text>
        {play ? <Shine delay={delay + 220} /> : null}
      </View>
    </Enter>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
  text: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label },
});
