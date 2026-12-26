import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import type { tourTarget } from "./navigation/tourTargets";
import { HIT_SLOP_Y } from "./touch";

interface Props<T extends string> {
  options: readonly { id: T; label: string; /** Marks the option for the guide. */ props?: ReturnType<typeof tourTarget> }[];
  value: T;
  onChange: (id: T) => void;
  /** Of the strip; an option gets `<testID>-<id>`. */
  testID: string;
  /** A switch between two views of a screen: in the "pill" themes the third surface instead of the accent fill (ADR 078, 092). */
  quiet?: boolean;
}

/** A strip of two or more choices in the theme's tab look: pill, underline or boxes (PWA `gg-tabs`). */
export function Segments<T extends string>({ options, value, onChange, testID, quiet = false }: Props<T>) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      style={[styles.tabs, theme.tabs === "pill" ? [{ backgroundColor: c.surface2 }, quiet && { borderWidth: 1, borderColor: c.border }] : theme.tabs === "boxed" ? styles.boxed : styles.underline]}
    >
      {options.map((v) => {
        const on = v.id === value;
        const look =
          theme.tabs === "underline"
            ? { borderBottomWidth: 2, borderRadius: 0, borderColor: on ? c.a1 : "transparent" }
            : theme.tabs === "boxed"
              ? { borderWidth: 1, borderRadius: theme.radii.sm, borderColor: on ? c.a1 : c.borderMed, backgroundColor: on ? c.a1 : "transparent" }
              : on && { backgroundColor: quiet ? c.surface3 : c.a1 };
        const color = theme.tabs === "underline" ? (on ? c.a2 : c.textSub) : on ? (quiet && theme.tabs === "pill" ? c.text : c.onAccent) : c.textMuted;
        return (
          <Pressable
            key={v.id}
            {...v.props}
            hitSlop={HIT_SLOP_Y}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            testID={`${testID}-${v.id}`}
            onPress={() => !on && onChange(v.id)}
            style={[styles.tab, look]}
          >
            <Text style={[styles.label, { color }]}>{v.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", padding: 2, borderRadius: 8 },
  boxed: { padding: 0, gap: 6 },
  underline: { padding: 0, borderRadius: 0 },
  tab: { flex: 1, alignItems: "center", minHeight: 36, justifyContent: "center", paddingVertical: 6, borderRadius: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
});
