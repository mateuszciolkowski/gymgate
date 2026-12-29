import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import hip from "../../assets/photos/hip.webp";
import squat from "../../assets/photos/squat.webp";
import { ScaledText as Text } from "./ScaledText";

const PHOTOS: Record<"hip" | "squat", number> = { hip, squat };

/**
 * An empty place that invites (ADR 141, PWA Invite): what a tap gives, instead of what is missing. The photo is one of the
 * exercise photos, kept in the app so it shows at once. `children`: the button and what goes under it.
 */
export function Invite({ photo, title, text, children }: { photo?: keyof typeof PHOTOS; title: string; text: string; children?: ReactNode }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.root}>
      {photo ? <Image source={PHOTOS[photo]} contentFit="cover" contentPosition={{ left: "50%", top: "45%" }} accessible={false} style={[styles.photo, { borderColor: c.borderMed }]} /> : null}
      <View>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>{title}</Text>
        <Text style={[styles.text, { color: c.textSub }]}>{text}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  // The photos have a white background in every theme.
  photo: { height: 148, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, backgroundColor: "#ffffff" },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 26 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, marginTop: 4 },
});
