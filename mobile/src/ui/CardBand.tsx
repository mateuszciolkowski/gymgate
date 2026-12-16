import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme";

/** The theme's three thin stripes along the top edge inside a main card (PWA `.gg-band`); nothing when the theme has none. */
export function CardBand() {
  const { theme } = useTheme();
  if (!theme.band) return null;
  const r = Math.max(theme.radii.lg - theme.cardBorderWidth, 0);
  return (
    <View testID="card-band" pointerEvents="none" style={[styles.band, { borderTopLeftRadius: r, borderTopRightRadius: r }]}>
      {theme.band.map((color, i) => (
        <View key={i} style={[styles.stripe, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
  stripe: { height: 3 },
});
